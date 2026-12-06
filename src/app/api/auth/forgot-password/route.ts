import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query, queryOne } from "@/lib/db";
import { hashPassword } from "@/lib/auth/session";
import { dispatchResetOtp } from "@/lib/auth/otp";
import { sendEmail } from "@/lib/notifications";
import {
  ensureSupabaseAuthUser,
  getSupabaseAnonClient,
  syncSupabaseAuthPassword,
} from "@/lib/supabase";
import { getAppUrl } from "@/lib/utils";

const forgotSchema = z.object({
  email: z.string().email(),
  channel: z.enum(["email", "phone"]).default("email"),
});

const legacyResetSchema = z.object({
  token: z.string().min(10),
  password: z.string().min(8),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    if (body.token && body.password) {
      const parsed = legacyResetSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid token or password." }, { status: 400 });
      }
      const user = await queryOne<{
        id: string;
        email: string;
        two_factor_reset_enabled: boolean;
        reset_otp_verified: boolean;
      }>(
        `SELECT id, email, two_factor_reset_enabled, reset_otp_verified FROM users
         WHERE reset_token = $1 AND reset_token_expires_at > NOW()`,
        [parsed.data.token]
      );
      if (!user) {
        return NextResponse.json(
          { error: "Reset link is invalid or expired." },
          { status: 400 }
        );
      }
      if (user.two_factor_reset_enabled && !user.reset_otp_verified) {
        return NextResponse.json(
          { error: "Please complete 2-step verification on /reset-password first." },
          { status: 403 }
        );
      }
      const passwordHash = await hashPassword(parsed.data.password);
      await query(
        `UPDATE users
         SET password_hash = $1, reset_token = NULL, reset_token_expires_at = NULL,
             reset_otp_hash = NULL, reset_otp_verified = FALSE, updated_at = NOW()
         WHERE id = $2`,
        [passwordHash, user.id]
      );
      await syncSupabaseAuthPassword(user.email, parsed.data.password);
      return NextResponse.json({ message: "Password updated successfully." });
    }

    const parsed = forgotSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Valid email required." }, { status: 400 });
    }

    const user = await queryOne<{
      id: string;
      email: string;
      full_name: string;
      role: string;
      phone: string | null;
      status: string;
      two_factor_reset_enabled: boolean;
    }>(
      `SELECT id, email, full_name, role, phone, status, two_factor_reset_enabled
       FROM users WHERE LOWER(email) = LOWER($1)`,
      [parsed.data.email]
    );

    if (!user || user.status === "suspended") {
      return NextResponse.json({
        message:
          "If an active account exists for that email, password reset instructions and a 2-step code have been dispatched.",
      });
    }

    if (parsed.data.channel === "phone" && !user.phone) {
      return NextResponse.json(
        {
          error:
            "No phone number is registered on this account. Please choose Gmail verification.",
        },
        { status: 400 }
      );
    }

    const token = crypto.randomBytes(24).toString("hex");
    await query(
      `UPDATE users
       SET reset_token = $1,
           reset_token_expires_at = NOW() + INTERVAL '1 hour',
           reset_otp_verified = FALSE,
           updated_at = NOW()
       WHERE id = $2`,
      [token, user.id]
    );

    const appUrl = getAppUrl();
    const resetPageUrl = `${appUrl}/reset-password?token=${token}&channel=${parsed.data.channel}`;

    // Trigger Supabase Auth Password Reset email redirecting to /reset-password
    let supabaseEmailSent = false;
    const supabaseAnon = getSupabaseAnonClient();
    if (supabaseAnon) {
      await ensureSupabaseAuthUser({
        email: user.email,
        fullName: user.full_name,
        role: user.role,
      });
      const { error: supaErr } = await supabaseAnon.auth.resetPasswordForEmail(
        user.email,
        { redirectTo: `${appUrl}/reset-password` }
      );
      if (!supaErr) {
        supabaseEmailSent = true;
      }
    }

    // Dispatch 2-step verification OTP if enabled (ON by default for all users)
    let otpInfo = null;
    if (user.two_factor_reset_enabled) {
      otpInfo = await dispatchResetOtp({
        userId: user.id,
        email: user.email,
        fullName: user.full_name,
        phone: user.phone,
        channel: parsed.data.channel,
      });
    }

    // Also log/send Grindit Up reset link pointing to /reset-password
    await sendEmail({
      to: user.email,
      subject: "Grindit Up Password Reset Link",
      templateName: "password_reset_link",
      html: `
        <h2>Reset Your Grindit Up Password</h2>
        <p>Hi ${user.full_name}, click below to open the Grindit Up Reset & 2-Step Verification page:</p>
        <p><a href="${resetPageUrl}">${resetPageUrl}</a></p>
      `,
      payload: { resetPageUrl, supabaseEmailSent },
    });

    return NextResponse.json({
      message: supabaseEmailSent
        ? "Supabase password reset link sent to your email. Click it or continue below with 2-step verification."
        : "Reset session created. Continue below to complete 2-step verification.",
      resetToken: token,
      supabaseEmailSent,
      twoFactorRequired: user.two_factor_reset_enabled,
      otpInfo,
      resetUrl: `/reset-password?token=${token}&channel=${parsed.data.channel}`,
    });
  } catch (err) {
    console.error("Password reset error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unable to process request." },
      { status: 500 }
    );
  }
}
