import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query, queryOne } from "@/lib/db";
import { AuthError, requireUser } from "@/lib/auth/session";
import {
  computeRazorpaySignature,
  createPaymentOrder,
  getRazorpayPublicConfig,
} from "@/lib/payments/razorpay";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { createNotification, sendEmail } from "@/lib/notifications";
import { logAudit } from "@/lib/audit";
import { assertMentorAvailableForCourse } from "@/lib/mentors/availability";

const orderSchema = z.object({
  courseId: z.string().uuid(),
  preferredMentorId: z.string().uuid().optional().nullable(),
  registrationData: z.object({
    fullName: z.string().min(2),
    dob: z.string().optional(),
    place: z.string().min(2),
    state: z.string().min(2),
    pincode: z.string().min(4),
    collegeName: z.string().min(2),
    rollNumber: z.string().min(1),
    phone: z.string().min(7),
    gmail: z.string().email(),
    academicYear: z.string().min(2),
    currentSemester: z.string().min(1),
  }),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const rl = checkRateLimit(`pay-order:${user.id}`, 15, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many payment attempts" }, { status: 429 });
    }

    const body = await req.json();
    const parsed = orderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Incomplete registration details" },
        { status: 400 }
      );
    }

    const course = await queryOne<{
      id: string;
      title: string;
      slug: string;
      fee_amount: string;
      whatsapp_group_link: string | null;
      status: string;
      is_published: boolean;
    }>(
      `SELECT id, title, slug, fee_amount::text, whatsapp_group_link, status, is_published FROM courses WHERE id = $1`,
      [parsed.data.courseId]
    );
    if (!course || course.status !== "approved" || !course.is_published) {
      return NextResponse.json({ error: "Course unavailable for enrollment" }, { status: 404 });
    }

    const existingActive = await queryOne<{ id: string }>(
      `SELECT id FROM enrollments WHERE user_id = $1 AND course_id = $2 AND status IN ('active', 'completed')`,
      [user.id, course.id]
    );
    if (existingActive) {
      return NextResponse.json(
        { error: "You are already enrolled in this course." },
        { status: 409 }
      );
    }

    // Update student profile details safely
    const r = parsed.data.registrationData;
    await query(
      `INSERT INTO student_profiles (user_id, dob, place, state, pincode, college_name, roll_number, academic_year, current_semester)
       VALUES ($1, NULLIF($2,'')::date, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (user_id) DO UPDATE SET
         dob = COALESCE(NULLIF($2,'')::date, student_profiles.dob),
         place = $3, state = $4, pincode = $5, college_name = $6,
         roll_number = $7, academic_year = $8, current_semester = $9, updated_at = NOW()`,
      [
        user.id,
        r.dob || "",
        r.place,
        r.state,
        r.pincode,
        r.collegeName,
        r.rollNumber,
        r.academicYear,
        r.currentSemester,
      ]
    );

    const fixedCourseMentor = await queryOne<{ mentor_id: string }>(
      `SELECT mentor_id FROM course_mentors WHERE course_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [course.id]
    );
    let chosenMentorId = fixedCourseMentor?.mentor_id ?? parsed.data.preferredMentorId ?? null;
    if (!fixedCourseMentor && chosenMentorId) {
      const check = await assertMentorAvailableForCourse(chosenMentorId, course.id);
      if (!check.allowed) {
        return NextResponse.json({ error: check.reason }, { status: 409 });
      }
    }

    const amount = parseFloat(course.fee_amount);
    const receipt = `RCPT-${Date.now().toString(36).toUpperCase()}`;

    // Free course (INR 0): skip payment gateway completely and activate enrollment directly
    if (!Number.isFinite(amount) || amount <= 0) {
      const freeOrderId = `free_${Date.now().toString(36)}_${user.id.slice(0, 6)}`;
      const txnRef = `TXN-FREE-${Date.now().toString(36).toUpperCase()}`;
      const freePayment = await queryOne<{ id: string }>(
        `INSERT INTO payments (
           user_id, course_id, razorpay_order_id, amount, currency, status, payment_method, mode, receipt_number, metadata
         ) VALUES ($1, $2, $3, 0, 'INR', 'paid', 'free_enrollment', 'test_mode', $4, $5::jsonb)
         RETURNING id`,
        [
          user.id,
          course.id,
          freeOrderId,
          receipt,
          JSON.stringify({ preferredMentorId: chosenMentorId, free: true }),
        ]
      );

      await query(
        `INSERT INTO transactions (payment_id, user_id, transaction_ref, type, amount, status, gateway_response)
         VALUES ($1, $2, $3, 'charge', 0, 'paid', $4::jsonb)`,
        [freePayment!.id, user.id, txnRef, JSON.stringify({ method: "free_enrollment" })]
      );

      await query(
        `INSERT INTO enrollments (
           user_id, course_id, registration_data, preferred_mentor_id, assigned_mentor_id, payment_id, status, enrolled_at
         ) VALUES ($1, $2, $3::jsonb, $4, $4, $5, 'active', NOW())
         ON CONFLICT (user_id, course_id) DO UPDATE SET
           registration_data = EXCLUDED.registration_data,
           preferred_mentor_id = EXCLUDED.preferred_mentor_id,
           assigned_mentor_id = COALESCE(EXCLUDED.preferred_mentor_id, enrollments.assigned_mentor_id),
           payment_id = EXCLUDED.payment_id,
           status = 'active',
           enrolled_at = COALESCE(enrollments.enrolled_at, NOW()),
           updated_at = NOW()`,
        [user.id, course.id, JSON.stringify(r), chosenMentorId, freePayment!.id]
      );

      if (chosenMentorId) {
        if (!fixedCourseMentor) {
          await query(
            `INSERT INTO course_mentors (course_id, mentor_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [course.id, chosenMentorId]
          );
        }
        const mentor = await queryOne<{ user_id: string; email: string; display_name: string }>(
          `SELECT m.user_id, u.email, m.display_name
           FROM mentors m JOIN users u ON u.id = m.user_id
           WHERE m.id = $1`,
          [chosenMentorId]
        );
        if (mentor) {
          await query(
            `INSERT INTO mentor_assignments (student_id, mentor_id, course_id, assigned_by, status, notes)
             VALUES ($1, $2, $3, $4, 'active', 'Selected during free course registration')`,
            [user.id, chosenMentorId, course.id, user.id]
          );
          await createNotification({
            userId: mentor.user_id,
            title: "New Student Selected You as Mentor",
            message: `${user.full_name} enrolled in ${course.title} and selected you as their mentor.`,
            type: "info",
            linkUrl: "/mentor",
          });
          await sendEmail({
            to: mentor.email,
            subject: `New Learner Assigned: ${user.full_name} (${course.title})`,
            templateName: "mentor_assignment",
            html: `<p>Hi ${mentor.display_name}, ${user.full_name} enrolled in ${course.title} and selected you as their mentor. Visit your Mentor Portal to track their progress.</p>`,
          });
        }
      }

      await createNotification({
        userId: user.id,
        title: "Free Enrollment Confirmed!",
        message: `You are now enrolled in ${course.title} (${receipt}). Start learning anytime!`,
        type: "success",
        linkUrl: `/student/courses/${course.slug}`,
      });

      await sendEmail({
        to: user.email,
        subject: `Enrollment Confirmed: ${course.title} (${receipt})`,
        templateName: "enrollment_confirmed",
        html: `<h2>Welcome to ${course.title}!</h2><p>Hi ${user.full_name}, your free enrollment (${receipt}) is active. Open your Student Portal to start learning.</p>`,
      });

      await logAudit({
        actorId: user.id,
        actorRole: user.role,
        action: "FREE_COURSE_ENROLLED",
        entityType: "course",
        entityId: course.id,
        details: { receipt, txnRef },
      });

      return NextResponse.json({
        freeEnrollment: true,
        verified: true,
        receiptNumber: receipt,
        transactionRef: txnRef,
        courseSlug: course.slug,
        whatsappGroupLink: course.whatsapp_group_link || null,
      });
    }

    const order = await createPaymentOrder({
      amountInInr: amount,
      receipt,
      notes: {
        userId: user.id,
        courseId: course.id,
        courseTitle: course.title,
      },
    });

    const payment = await queryOne<{ id: string }>(
      `INSERT INTO payments (
         user_id, course_id, razorpay_order_id, amount, currency, status, mode, receipt_number, metadata
       ) VALUES ($1, $2, $3, $4, 'INR', 'created', $5, $6, $7::jsonb)
       RETURNING id`,
      [
        user.id,
        course.id,
        order.orderId,
        amount,
        order.mode,
        receipt,
        JSON.stringify({ preferredMentorId: chosenMentorId }),
      ]
    );

    await query(
      `INSERT INTO enrollments (user_id, course_id, registration_data, preferred_mentor_id, payment_id, status)
       VALUES ($1, $2, $3::jsonb, $4, $5, 'pending_payment')
       ON CONFLICT (user_id, course_id) DO UPDATE SET
         registration_data = EXCLUDED.registration_data,
         preferred_mentor_id = EXCLUDED.preferred_mentor_id,
         payment_id = EXCLUDED.payment_id,
         status = 'pending_payment',
         updated_at = NOW()`,
      [
        user.id,
        course.id,
        JSON.stringify(r),
        chosenMentorId,
        payment!.id,
      ]
    );

    // For local test_mode only, provide a signed test token helper so the client checkout modal
    // can submit a genuine HMAC-verified test transaction (never bypassing verifyRazorpaySignature!).
    const testPaymentId =
      order.mode === "test_mode"
        ? `pay_test_${Date.now().toString(36)}`
        : undefined;
    const testSignature =
      order.mode === "test_mode" && testPaymentId
        ? computeRazorpaySignature(order.orderId, testPaymentId)
        : undefined;

    return NextResponse.json({
      paymentDbId: payment!.id,
      orderId: order.orderId,
      amountPaise: order.amountPaise,
      amountInr: amount,
      currency: order.currency,
      mode: order.mode,
      keyId: getRazorpayPublicConfig().keyId,
      receipt,
      testCheckoutCredentials:
        order.mode === "test_mode"
          ? { paymentId: testPaymentId, signature: testSignature }
          : undefined,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Create payment order error:", err);
    return NextResponse.json({ error: "Failed to initiate payment order" }, { status: 500 });
  }
}
