import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query, queryOne } from "@/lib/db";
import { AuthError, requireUser } from "@/lib/auth/session";
import { verifyRazorpaySignature } from "@/lib/payments/razorpay";
import { createNotification, sendEmail } from "@/lib/notifications";
import { logAudit } from "@/lib/audit";

const verifySchema = z.object({
  orderId: z.string().min(4),
  paymentId: z.string().min(4),
  signature: z.string().min(10),
  paymentMethod: z.string().default("upi"),
  simulatedOutcome: z.enum(["paid", "failed", "pending"]).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payment verification payload" }, { status: 400 });
    }

    const payment = await queryOne<{
      id: string;
      user_id: string;
      course_id: string;
      amount: string;
      mode: "razorpay" | "test_mode";
      receipt_number: string;
      status: string;
    }>(
      `SELECT id, user_id, course_id, amount::text, mode, receipt_number, status
       FROM payments WHERE razorpay_order_id = $1 AND user_id = $2`,
      [parsed.data.orderId, user.id]
    );

    if (!payment) {
      return NextResponse.json({ error: "Payment order not found" }, { status: 404 });
    }

    // Handle simulated failed/pending states strictly in test_mode (never activate enrollment!)
    if (payment.mode === "test_mode" && parsed.data.simulatedOutcome === "failed") {
      await query(
        `UPDATE payments SET status = 'failed', payment_method = $1, updated_at = NOW() WHERE id = $2`,
        [parsed.data.paymentMethod, payment.id]
      );
      await query(
        `INSERT INTO transactions (payment_id, user_id, transaction_ref, type, amount, status)
         VALUES ($1, $2, $3, 'charge', $4, 'failed')`,
        [payment.id, user.id, `TXN-FAIL-${Date.now().toString(36)}`, payment.amount]
      );
      await sendEmail({
        to: user.email,
        subject: "Grindit Up Payment Failed — Action Required",
        templateName: "payment_failed",
        html: `<p>Hi ${user.full_name}, your payment for order <strong>${parsed.data.orderId}</strong> could not be completed. No course access was activated.</p>`,
      });
      return NextResponse.json(
        { verified: false, status: "failed", error: "Payment failed. Course not activated." },
        { status: 402 }
      );
    }

    if (payment.mode === "test_mode" && parsed.data.simulatedOutcome === "pending") {
      await query(
        `UPDATE payments SET status = 'pending', payment_method = $1, updated_at = NOW() WHERE id = $2`,
        [parsed.data.paymentMethod, payment.id]
      );
      return NextResponse.json({
        verified: false,
        status: "pending",
        message: "Payment is pending confirmation. Access remains locked until verified.",
      });
    }

    // Mandatory HMAC-SHA256 verification on backend
    const signatureValid = verifyRazorpaySignature({
      orderId: parsed.data.orderId,
      paymentId: parsed.data.paymentId,
      signature: parsed.data.signature,
    });

    if (!signatureValid) {
      await query(`UPDATE payments SET status = 'failed', updated_at = NOW() WHERE id = $1`, [
        payment.id,
      ]);
      return NextResponse.json(
        { verified: false, error: "Invalid payment signature. Verification rejected." },
        { status: 400 }
      );
    }

    await query(
      `UPDATE payments
       SET status = 'paid',
           razorpay_payment_id = $1,
           razorpay_signature = $2,
           payment_method = $3,
           updated_at = NOW()
       WHERE id = $4`,
      [parsed.data.paymentId, parsed.data.signature, parsed.data.paymentMethod, payment.id]
    );

    const txnRef = `TXN-${Date.now().toString(36).toUpperCase()}`;
    await query(
      `INSERT INTO transactions (payment_id, user_id, transaction_ref, type, amount, status, gateway_response)
       VALUES ($1, $2, $3, 'charge', $4, 'paid', $5::jsonb)`,
      [
        payment.id,
        user.id,
        txnRef,
        payment.amount,
        JSON.stringify({ paymentId: parsed.data.paymentId, method: parsed.data.paymentMethod }),
      ]
    );

    const fixedMentor = await queryOne<{ mentor_id: string }>(
      `SELECT mentor_id FROM course_mentors WHERE course_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [payment.course_id]
    );

    // Activate enrollment ONLY after verified backend payment
    const enrollment = await queryOne<{
      id: string;
      preferred_mentor_id: string | null;
      course_id: string;
    }>(
      `UPDATE enrollments
       SET status = 'active',
           assigned_mentor_id = COALESCE($2, preferred_mentor_id),
           preferred_mentor_id = COALESCE($2, preferred_mentor_id),
           enrolled_at = NOW(),
           updated_at = NOW()
       WHERE payment_id = $1
       RETURNING id, preferred_mentor_id, course_id`,
      [payment.id, fixedMentor?.mentor_id ?? null]
    );

    if (!fixedMentor && enrollment?.preferred_mentor_id) {
      await query(
        `INSERT INTO course_mentors (course_id, mentor_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [enrollment.course_id, enrollment.preferred_mentor_id]
      );
    }

    const course = await queryOne<{
      title: string;
      slug: string;
      whatsapp_group_link: string | null;
    }>(
      `SELECT title, slug, whatsapp_group_link FROM courses WHERE id = $1`,
      [payment.course_id]
    );

    await createNotification({
      userId: user.id,
      title: "Enrollment Confirmed!",
      message: `Your payment (${payment.receipt_number}) is verified. Access to ${course?.title} is now active.`,
      type: "success",
      linkUrl: `/student/courses/${course?.slug}`,
    });

    await sendEmail({
      to: user.email,
      subject: `Enrollment Confirmed: ${course?.title} (${payment.receipt_number})`,
      templateName: "enrollment_confirmed",
      html: `
        <h2>Welcome to ${course?.title}!</h2>
        <p>Hi ${user.full_name}, your payment of <strong>INR ${payment.amount}</strong> has been verified.</p>
        <p><strong>Receipt:</strong> ${payment.receipt_number} | <strong>Transaction:</strong> ${txnRef}</p>
        <p>You now have full access to your modules, video lectures, practice quizzes, and examinations in the Student Portal.</p>
      `,
    });

    // Notify Admin & Assigned Mentor
    const admins = await query<{ id: string }>(
      `SELECT id FROM users WHERE role = 'admin' AND status = 'active'`
    );
    for (const adm of admins.rows) {
      await createNotification({
        userId: adm.id,
        title: "New Verified Enrollment",
        message: `${user.full_name} enrolled in ${course?.title} (INR ${payment.amount}).`,
        type: "info",
        linkUrl: "/admin",
      });
    }

    if (enrollment?.preferred_mentor_id) {
      const mentor = await queryOne<{ user_id: string; email: string; display_name: string }>(
        `SELECT m.user_id, u.email, m.display_name FROM mentors m JOIN users u ON u.id = m.user_id WHERE m.id = $1`,
        [enrollment.preferred_mentor_id]
      );
      if (mentor) {
        await query(
          `INSERT INTO mentor_assignments (student_id, mentor_id, course_id, status, notes)
           VALUES ($1, $2, $3, 'active', 'Assigned via verified enrollment preference')`,
          [user.id, enrollment.preferred_mentor_id, enrollment.course_id]
        );
        await createNotification({
          userId: mentor.user_id,
          title: "New Student Assigned",
          message: `${user.full_name} selected you as mentor for ${course?.title}.`,
          type: "info",
          linkUrl: "/mentor",
        });
        await sendEmail({
          to: mentor.email,
          subject: `New Student Assigned: ${user.full_name}`,
          templateName: "mentor_assignment",
          html: `<p>Hi ${mentor.display_name}, ${user.full_name} has enrolled in ${course?.title} and been assigned to you.</p>`,
        });
      }
    }

    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "PAYMENT_VERIFIED_ENROLLMENT_ACTIVE",
      entityType: "payment",
      entityId: payment.id,
      details: { receipt: payment.receipt_number, txnRef, courseId: payment.course_id },
    });

    return NextResponse.json({
      verified: true,
      status: "paid",
      receiptNumber: payment.receipt_number,
      transactionRef: txnRef,
      courseSlug: course?.slug,
      whatsappGroupLink: course?.whatsapp_group_link || null,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Verify payment error:", err);
    return NextResponse.json({ error: "Payment verification failed" }, { status: 500 });
  }
}
