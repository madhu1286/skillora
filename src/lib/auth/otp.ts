import crypto from "node:crypto";
import { query } from "@/lib/db";
import { sendEmail } from "@/lib/notifications";

export function generateSixDigitOtp(): string {
  return String(crypto.randomInt(100000, 999999));
}

export function hashOtp(otp: string): string {
  return crypto.createHash("sha256").update(otp.trim()).digest("hex");
}

export function maskPhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\s+/g, "");
  if (digits.length <= 4) return "****";
  return `${"*".repeat(Math.max(4, digits.length - 4))}${digits.slice(-4)}`;
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return email;
  const visible = local.slice(0, 2);
  return `${visible}${"*".repeat(Math.max(2, local.length - 2))}@${domain}`;
}

export async function dispatchResetOtp(params: {
  userId: string;
  email: string;
  fullName: string;
  phone: string | null;
  channel: "email" | "phone";
}): Promise<{
  channel: "email" | "phone";
  destinationMasked: string;
  deliveryMode: "email" | "sms_webhook" | "local_dev_preview";
  devOtpPreview?: string;
}> {
  const otp = generateSixDigitOtp();
  const otpHash = hashOtp(otp);

  await query(
    `UPDATE users
     SET reset_otp_hash = $1,
         reset_otp_channel = $2,
         reset_otp_expires_at = NOW() + INTERVAL '15 minutes',
         reset_otp_verified = FALSE,
         updated_at = NOW()
     WHERE id = $3`,
    [otpHash, params.channel, params.userId]
  );

  if (params.channel === "phone") {
    if (!params.phone) {
      throw new Error(
        "No phone number is registered on this account. Please verify via Gmail instead."
      );
    }

    if (process.env.SMS_WEBHOOK_URL) {
      const smsRes = await fetch(process.env.SMS_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: params.phone,
          message: `Your Grindit Up 2-Step Password Reset code is ${otp}. Valid for 15 minutes.`,
        }),
      });
      if (smsRes.ok) {
        return {
          channel: "phone",
          destinationMasked: maskPhone(params.phone) || "Phone",
          deliveryMode: "sms_webhook",
        };
      }
    }

    // Honest local preview when SMS gateway is not configured
    return {
      channel: "phone",
      destinationMasked: maskPhone(params.phone) || "Phone",
      deliveryMode: "local_dev_preview",
      devOtpPreview: otp,
    };
  }

  const mailResult = await sendEmail({
    to: params.email,
    subject: `Grindit Up 2-Step Verification Code: ${otp}`,
    templateName: "reset_password_otp",
    html: `
      <h2>Grindit Up 2-Step Verification</h2>
      <p>Hi ${params.fullName}, use this 6-digit code to verify your password reset request:</p>
      <p style="font-size:28px;font-weight:bold;letter-spacing:6px;">${otp}</p>
      <p>This code expires in 15 minutes.</p>
    `,
    payload: { otpPreview: otp },
  });

  return {
    channel: "email",
    destinationMasked: maskEmail(params.email),
    deliveryMode: mailResult.status === "sent" ? "email" : "local_dev_preview",
    devOtpPreview: mailResult.status === "sent" ? undefined : otp,
  };
}
