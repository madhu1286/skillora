import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query, queryOne } from "@/lib/db";
import {
  hashPassword,
  setSessionCookie,
  signSessionToken,
} from "@/lib/auth/session";
import { dispatchResetOtp, hashOtp, maskEmail, maskPhone } from "@/lib/auth/otp";
import { getSupabaseAdminClient, syncSupabaseAuthPassword } from "@/lib/supabase";
import { logAudit } from "@/lib/audit";
import type { UserRole, UserStatus } from "@/types";

const completeSchema = z.object({
  resetToken: z.string().min(10),
  mode: z.enum(["change_password", "direct_login"]),
  newPassword: z.string().min(8).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action } = body;

    // 1. Initialize from Supabase Auth recovery link (#access_token or ?code exchanged)
    if (action === "init_from_supabase") {
      const { supabaseAccessToken } = body;
      if (!supabaseAccessToken) {
        return NextResponse.json({ error: "Missing Supabase token" }, { status: 400 });
      }

      const supabaseAdmin = getSupabaseAdminClient();
      if (!supabaseAdmin) {
        return NextResponse.json(
          { error: "Supabase Auth is not configured on server" },
          { status: 500 }
        );
      }

      const { data: supaData, error: supaErr } = await supabaseAdmin.auth.getUser(
        supabaseAccessToken
      );
      if (supaErr || !supaData?.user?.email) {
        return NextResponse.json(
          { error: "Invalid or expired Supabase reset link." },
          { status: 401 }
        );
      }

      const user = await queryOne<{
        id: string;
        email: string;
        full_name: string;
        phone: string | null;
        status: UserStatus;
        two_factor_reset_enabled: boolean;
      }>(
        `SELECT id, email, full_name, phone, status, two_factor_reset_enabled
         FROM users WHERE LOWER(email) = LOWER($1)`,
        [supaData.user.email]
      );

      if (!user || user.status === "suspended") {
        return NextResponse.json(
          { error: "Account not found or suspended." },
          { status: 404 }
        );
      }

      const resetToken = crypto.randomBytes(24).toString("hex");
      await query(
        `UPDATE users
         SET reset_token = $1,
             reset_token_expires_at = NOW() + INTERVAL '1 hour',
             reset_otp_verified = FALSE,
             updated_at = NOW()
         WHERE id = $2`,
        [resetToken, user.id]
      );

      return NextResponse.json({
        resetToken,
        email: user.email,
        maskedEmail: maskEmail(user.email),
        hasPhone: Boolean(user.phone),
        maskedPhone: maskPhone(user.phone),
        twoFactorRequired: user.two_factor_reset_enabled,
        twoFactorVerified: false,
      });
    }

    // 2. Initialize from Grindit Up ?token=... link
    if (action === "init_from_token") {
      const { resetToken } = body;
      const user = await queryOne<{
        id: string;
        email: string;
        phone: string | null;
        status: UserStatus;
        two_factor_reset_enabled: boolean;
        reset_otp_verified: boolean;
      }>(
        `SELECT id, email, phone, status, two_factor_reset_enabled, reset_otp_verified
         FROM users
         WHERE reset_token = $1 AND reset_token_expires_at > NOW()`,
        [resetToken]
      );

      if (!user || user.status === "suspended") {
        return NextResponse.json(
          { error: "Reset link is invalid or has expired." },
          { status: 400 }
        );
      }

      return NextResponse.json({
        resetToken,
        email: user.email,
        maskedEmail: maskEmail(user.email),
        hasPhone: Boolean(user.phone),
        maskedPhone: maskPhone(user.phone),
        twoFactorRequired: user.two_factor_reset_enabled,
        twoFactorVerified: user.reset_otp_verified,
      });
    }

    // 3. Send 2-Step Verification OTP via Gmail or Phone Number
    if (action === "send_otp") {
      const { resetToken, channel } = body;
      const user = await queryOne<{
        id: string;
        email: string;
        full_name: string;
        phone: string | null;
      }>(
        `SELECT id, email, full_name, phone
         FROM users
         WHERE reset_token = $1 AND reset_token_expires_at > NOW()`,
        [resetToken]
      );

      if (!user) {
        return NextResponse.json(
          { error: "Reset session expired. Please request a new reset link." },
          { status: 400 }
        );
      }

      const otpInfo = await dispatchResetOtp({
        userId: user.id,
        email: user.email,
        fullName: user.full_name,
        phone: user.phone,
        channel: channel === "phone" ? "phone" : "email",
      });

      return NextResponse.json({
        message: `2-step verification code prepared via ${otpInfo.channel === "phone" ? "Phone Number" : "Gmail"}.`,
        otpInfo,
      });
    }

    // 4. Verify 6-Digit 2-Step OTP
    if (action === "verify_otp") {
      const { resetToken, otp } = body;
      if (!resetToken || !otp) {
        return NextResponse.json({ error: "Verification code is required." }, { status: 400 });
      }

      const user = await queryOne<{
        id: string;
        reset_otp_hash: string | null;
        reset_otp_expires_at: string | null;
      }>(
        `SELECT id, reset_otp_hash, reset_otp_expires_at::text
         FROM users
         WHERE reset_token = $1 AND reset_token_expires_at > NOW() AND reset_otp_expires_at > NOW()`,
        [resetToken]
      );

      if (!user || !user.reset_otp_hash) {
        return NextResponse.json(
          { error: "Verification code expired or not requested yet." },
          { status: 400 }
        );
      }

      if (hashOtp(String(otp)) !== user.reset_otp_hash) {
        return NextResponse.json(
          { error: "Invalid 6-digit verification code." },
          { status: 400 }
        );
      }

      await query(
        `UPDATE users SET reset_otp_verified = TRUE, updated_at = NOW() WHERE id = $1`,
        [user.id]
      );

      return NextResponse.json({
        verified: true,
        message: "2-step verification passed! You can now change your password or login directly.",
      });
    }

    // 5. Complete Reset: Change Password OR Login Directly
    if (action === "complete_reset") {
      const parsed = completeSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Invalid reset request." }, { status: 400 });
      }

      const user = await queryOne<{
        id: string;
        email: string;
        full_name: string;
        role: UserRole;
        status: UserStatus;
        two_factor_reset_enabled: boolean;
        reset_otp_verified: boolean;
      }>(
        `SELECT id, email, full_name, role, status, two_factor_reset_enabled, reset_otp_verified
         FROM users
         WHERE reset_token = $1 AND reset_token_expires_at > NOW()`,
        [parsed.data.resetToken]
      );

      if (!user) {
        return NextResponse.json(
          { error: "Reset session is invalid or expired." },
          { status: 400 }
        );
      }

      if (user.status === "pending_verification") {
        return NextResponse.json(
          { error: "Your Faculty/Mentor account is still awaiting Admin verification." },
          { status: 403 }
        );
      }
      if (user.status === "suspended") {
        return NextResponse.json(
          { error: "Your account is suspended." },
          { status: 403 }
        );
      }

      if (user.two_factor_reset_enabled && !user.reset_otp_verified) {
        return NextResponse.json(
          { error: "2-step verification is required before completing reset or direct login." },
          { status: 403 }
        );
      }

      if (parsed.data.mode === "change_password") {
        if (!parsed.data.newPassword || parsed.data.newPassword.length < 8) {
          return NextResponse.json(
            { error: "New password must be at least 8 characters." },
            { status: 400 }
          );
        }
        const passwordHash = await hashPassword(parsed.data.newPassword);
        await query(
          `UPDATE users
           SET password_hash = $1,
               reset_token = NULL,
               reset_token_expires_at = NULL,
               reset_otp_hash = NULL,
               reset_otp_verified = FALSE,
               updated_at = NOW()
           WHERE id = $2`,
          [passwordHash, user.id]
        );
        await syncSupabaseAuthPassword(user.email, parsed.data.newPassword);
      } else {
        await query(
          `UPDATE users
           SET reset_token = NULL,
               reset_token_expires_at = NULL,
               reset_otp_hash = NULL,
               reset_otp_verified = FALSE,
               updated_at = NOW()
           WHERE id = $1`,
          [user.id]
        );
      }

      const sessionToken = await signSessionToken({
        userId: user.id,
        role: user.role,
        email: user.email,
      });
      await setSessionCookie(sessionToken);

      await logAudit({
        actorId: user.id,
        actorRole: user.role,
        action:
          parsed.data.mode === "change_password"
            ? "PASSWORD_RESET_WITH_2FA"
            : "DIRECT_LOGIN_FROM_RESET_WITH_2FA",
        entityType: "user",
        entityId: user.id,
      });

      return NextResponse.json({
        ok: true,
        mode: parsed.data.mode,
        redirectTo: `/${user.role}`,
        message:
          parsed.data.mode === "change_password"
            ? "Password updated! Signing you in..."
            : "Verified! Signing you in directly...",
      });
    }

    return NextResponse.json({ error: "Unknown reset action" }, { status: 400 });
  } catch (err) {
    console.error("Reset password API error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Reset failed" },
      { status: 500 }
    );
  }
}
