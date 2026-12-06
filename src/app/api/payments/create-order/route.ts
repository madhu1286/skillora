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
      fee_amount: string;
      status: string;
      is_published: boolean;
    }>(
      `SELECT id, title, fee_amount::text, status, is_published FROM courses WHERE id = $1`,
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

    const amount = parseFloat(course.fee_amount);
    const receipt = `RCPT-${Date.now().toString(36).toUpperCase()}`;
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
        JSON.stringify({ preferredMentorId: parsed.data.preferredMentorId ?? null }),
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
        parsed.data.preferredMentorId ?? null,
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
