import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit";
import { createNotification } from "@/lib/notifications";

export async function POST(req: NextRequest) {
  try {
    const admin = await requireRole(["admin"]);
    const body = await req.json();
    const { paymentId, action } = body;

    if (action === "refund" && paymentId) {
      const payment = await queryOne<{
        id: string;
        user_id: string;
        amount: string;
        course_id: string | null;
      }>(`SELECT id, user_id, amount::text, course_id FROM payments WHERE id = $1`, [
        paymentId,
      ]);
      if (!payment) {
        return NextResponse.json({ error: "Payment not found" }, { status: 404 });
      }

      await query(`UPDATE payments SET status = 'refunded', updated_at = NOW() WHERE id = $1`, [
        paymentId,
      ]);
      await query(
        `INSERT INTO transactions (payment_id, user_id, transaction_ref, type, amount, status)
         VALUES ($1, $2, $3, 'refund', $4, 'refunded')`,
        [payment.id, payment.user_id, `RFD-${Date.now().toString(36).toUpperCase()}`, payment.amount]
      );
      if (payment.course_id) {
        await query(
          `UPDATE enrollments SET status = 'withdrawn', updated_at = NOW() WHERE payment_id = $1`,
          [paymentId]
        );
      }

      await createNotification({
        userId: payment.user_id,
        title: "Payment Refunded",
        message: `Your payment of INR ${payment.amount} has been refunded by Admin.`,
        type: "info",
      });

      await logAudit({
        actorId: admin.id,
        actorRole: admin.role,
        action: "PAYMENT_REFUNDED",
        entityType: "payment",
        entityId: paymentId,
        details: { amount: payment.amount },
      });

      return NextResponse.json({ message: "Refund processed" });
    }

    return NextResponse.json({ error: "Invalid payment action" }, { status: 400 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Payment management failed" }, { status: 500 });
  }
}
