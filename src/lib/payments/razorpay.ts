import crypto from "node:crypto";
import Razorpay from "razorpay";

const TEST_FALLBACK_SECRET = "grindit_up_test_razorpay_secret_only_for_dev";

export function isLiveRazorpayConfigured(): boolean {
  return Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

export function getRazorpayPublicConfig() {
  return {
    configured: isLiveRazorpayConfigured(),
    keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID || "rzp_test_grinditup_local",
    mode: isLiveRazorpayConfigured() ? ("razorpay" as const) : ("test_mode" as const),
  };
}

export async function createPaymentOrder(params: {
  amountInInr: number;
  receipt: string;
  notes?: Record<string, string>;
}): Promise<{
  orderId: string;
  amountPaise: number;
  currency: string;
  mode: "razorpay" | "test_mode";
}> {
  const amountPaise = Math.max(100, Math.round(params.amountInInr * 100));

  if (isLiveRazorpayConfigured()) {
    const client = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID!,
      key_secret: process.env.RAZORPAY_KEY_SECRET!,
    });
    const order = await client.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt: params.receipt,
      notes: params.notes,
    });
    return {
      orderId: order.id,
      amountPaise: Number(order.amount),
      currency: order.currency,
      mode: "razorpay",
    };
  }

  // Deterministic local test-mode order ID with real HMAC-SHA256 verification
  const orderId = `order_test_${crypto.randomBytes(8).toString("hex")}`;
  return {
    orderId,
    amountPaise,
    currency: "INR",
    mode: "test_mode",
  };
}

export function computeRazorpaySignature(orderId: string, paymentId: string): string {
  const secret = process.env.RAZORPAY_KEY_SECRET || TEST_FALLBACK_SECRET;
  return crypto
    .createHmac("sha256", secret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");
}

export function verifyRazorpaySignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  const expected = computeRazorpaySignature(params.orderId, params.paymentId);
  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(params.signature, "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export function verifyWebhookSignature(rawBody: string, signature: string): boolean {
  const secret =
    process.env.RAZORPAY_WEBHOOK_SECRET ||
    process.env.RAZORPAY_KEY_SECRET ||
    TEST_FALLBACK_SECRET;
  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(signature, "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}
