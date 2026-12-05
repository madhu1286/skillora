import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { verifyWebhookSignature } from "@/lib/payments/razorpay";

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const sig = req.headers.get("x-razorpay-signature") || "";

  if (!verifyWebhookSignature(rawBody, sig)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 400 });
  }

  try {
    const event = JSON.parse(rawBody) as {
      event?: string;
      payload?: { payment?: { entity?: { id?: string; order_id?: string; method?: string } } };
    };
    const entity = event.payload?.payment?.entity;

    if (event.event === "payment.captured" && entity?.order_id) {
      await query(
        `UPDATE payments
         SET status = 'paid', razorpay_payment_id = $1, payment_method = $2, updated_at = NOW()
         WHERE razorpay_order_id = $3`,
        [entity.id ?? null, entity.method ?? "upi", entity.order_id]
      );
      await query(
        `UPDATE enrollments e
         SET status = 'active', enrolled_at = COALESCE(enrolled_at, NOW()), updated_at = NOW()
         FROM payments p
         WHERE e.payment_id = p.id AND p.razorpay_order_id = $1`,
        [entity.order_id]
      );
    } else if (event.event === "payment.failed" && entity?.order_id) {
      await query(
        `UPDATE payments SET status = 'failed', updated_at = NOW() WHERE razorpay_order_id = $1`,
        [entity.order_id]
      );
    }

    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: "Malformed webhook payload" }, { status: 400 });
  }
}
