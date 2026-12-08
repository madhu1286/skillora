import dns from "node:dns/promises";
import { execSql, query, queryOne } from "@/lib/db";
import { generateSixDigitOtp, hashOtp } from "@/lib/auth/otp";
import { sendEmail } from "@/lib/notifications";

const DISPOSABLE_DOMAINS = new Set([
  "mailinator.com",
  "tempmail.com",
  "temp-mail.org",
  "guerrillamail.com",
  "guerrillamail.info",
  "sharklasers.com",
  "yopmail.com",
  "yopmail.fr",
  "10minutemail.com",
  "10minutemail.net",
  "trashmail.com",
  "throwawaymail.com",
  "dispostable.com",
  "fakeinbox.com",
  "getnada.com",
  "maildrop.cc",
  "mintemail.com",
  "mohmal.com",
  "emailondeck.com",
  "burnermail.io",
  "example.com",
  "example.org",
  "test.com",
  "fake.com",
]);

let signupOtpTableEnsured = false;

export async function ensureSignupOtpTable(): Promise<void> {
  if (signupOtpTableEnsured) return;
  await execSql(`
    CREATE TABLE IF NOT EXISTS signup_email_otps (
      email TEXT PRIMARY KEY,
      otp_hash TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      verified BOOLEAN NOT NULL DEFAULT FALSE,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  signupOtpTableEnsured = true;
}

export function isDisposableEmailDomain(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@")[1] || "";
  if (!domain || !domain.includes(".")) return true;
  if (DISPOSABLE_DOMAINS.has(domain)) return true;
  for (const blocked of DISPOSABLE_DOMAINS) {
    if (domain.endsWith(`.${blocked}`)) return true;
  }
  return false;
}

export async function hasRealMailServer(email: string): Promise<boolean> {
  const domain = email.trim().toLowerCase().split("@")[1] || "";
  if (!domain) return false;
  // Common trusted providers fast-path (avoids unnecessary DNS wait)
  if (
    ["gmail.com", "googlemail.com", "outlook.com", "hotmail.com", "yahoo.com", "icloud.com"].includes(
      domain
    )
  ) {
    return true;
  }
  try {
    const mx = await dns.resolveMx(domain);
    return Array.isArray(mx) && mx.length > 0;
  } catch {
    return false;
  }
}

export type OtpVerificationScope = "signup" | "college_workshop" | "workshop";

const OTP_SCOPE_CONFIG: Record<
  OtpVerificationScope,
  {
    prefix: string;
    purposePrompt: string;
    subjectPrefix: string;
    templateName: string;
  }
> = {
  signup: {
    prefix: "",
    purposePrompt: "confirm your email and create your Grindit Up account",
    subjectPrefix: "Grindit Up Verification Code",
    templateName: "signup_email_otp",
  },
  college_workshop: {
    prefix: "cw:",
    purposePrompt:
      "confirm your Gmail for the College Workshop so your certificate can be sent after completion",
    subjectPrefix: "Grindit Up College Workshop Verification Code",
    templateName: "college_workshop_email_otp",
  },
  workshop: {
    prefix: "ws:",
    purposePrompt:
      "confirm your Gmail for Direct Workshop registration so your certificate can be sent after completion",
    subjectPrefix: "Grindit Up Workshop Verification Code",
    templateName: "workshop_email_otp",
  },
};

function getOtpStorageKey(email: string, scope: OtpVerificationScope = "signup"): string {
  const normalized = email.trim().toLowerCase();
  return `${OTP_SCOPE_CONFIG[scope].prefix}${normalized}`;
}

export async function issueSignupOtp(params: {
  email: string;
  fullName?: string;
  scope?: OtpVerificationScope;
}): Promise<{
  sent: boolean;
  provider: string;
  devOtpPreview?: string;
  error?: string;
}> {
  await ensureSignupOtpTable();
  const normalizedEmail = params.email.trim().toLowerCase();
  const scope: OtpVerificationScope = params.scope || "signup";
  const scopeConfig = OTP_SCOPE_CONFIG[scope];
  const storageKey = getOtpStorageKey(normalizedEmail, scope);

  // Enforce 30-second cooldown between resend attempts
  const recent = await queryOne<{ created_at: string }>(
    `SELECT created_at::text FROM signup_email_otps
     WHERE email = $1 AND created_at > NOW() - INTERVAL '30 seconds'`,
    [storageKey]
  );
  if (recent) {
    return {
      sent: false,
      provider: "rate_limit",
      error: "Please wait 30 seconds before requesting another OTP.",
    };
  }

  const otp = generateSixDigitOtp();
  const otpHash = hashOtp(otp);

  await query(
    `INSERT INTO signup_email_otps (email, otp_hash, attempts, verified, expires_at, created_at)
     VALUES ($1, $2, 0, FALSE, NOW() + INTERVAL '10 minutes', NOW())
     ON CONFLICT (email) DO UPDATE SET
       otp_hash = EXCLUDED.otp_hash,
       attempts = 0,
       verified = FALSE,
       expires_at = EXCLUDED.expires_at,
       created_at = NOW()`,
    [storageKey, otpHash]
  );

  const displayName = params.fullName?.trim() || "Learner";

  const mailResult = await sendEmail({
    to: normalizedEmail,
    subject: `${scopeConfig.subjectPrefix}: ${otp}`,
    templateName: scopeConfig.templateName,
    text: `Hi ${displayName}, your Grindit Up verification code is ${otp}. Enter it to ${scopeConfig.purposePrompt}. This code expires in 10 minutes.`,
    html: `
      <div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;margin:auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px;">
        <h2 style="margin:0 0 8px;color:#4c1d95;">Verify Your Email — Grindit Up</h2>
        <p style="color:#334155;font-size:14px;">Hi ${displayName}, enter this 6-digit verification code to ${scopeConfig.purposePrompt}:</p>
        <div style="margin:20px 0;padding:16px;background:#f8fafc;border-radius:12px;text-align:center;font-size:32px;font-weight:800;letter-spacing:8px;color:#0f172a;">
          ${otp}
        </div>
        <p style="color:#64748b;font-size:12px;">This code expires in 10 minutes. If you didn't request this, you can safely ignore this email.</p>
      </div>
    `,
    payload: { email: normalizedEmail, scope },
  });

  if (mailResult.status === "sent") {
    return { sent: true, provider: mailResult.provider };
  }

  // Only allow local OTP preview in non-production local development (never on Vercel production!)
  const isLocalDev =
    process.env.NODE_ENV !== "production" && process.env.VERCEL !== "1";

  if (isLocalDev) {
    return {
      sent: true,
      provider: "local_dev_preview",
      devOtpPreview: otp,
    };
  }

  return {
    sent: false,
    provider: mailResult.provider,
    error:
      mailResult.status === "failed"
        ? `OTP email failed to deliver (${mailResult.errorMessage || "SMTP error"}). Verify GMAIL_USER & GMAIL_APP_PASSWORD.`
        : "Email OTP delivery is not configured on the server yet. Admin must configure GMAIL_USER + GMAIL_APP_PASSWORD (or RESEND_API_KEY) in Vercel Environment Variables.",
  };
}

export async function verifySignupOtpCode(params: {
  email: string;
  otp: string;
  scope?: OtpVerificationScope;
}): Promise<{ ok: boolean; error?: string }> {
  await ensureSignupOtpTable();
  const storageKey = getOtpStorageKey(params.email, params.scope || "signup");
  const row = await queryOne<{
    otp_hash: string;
    attempts: number;
    verified: boolean;
    expired: boolean;
  }>(
    `SELECT otp_hash, attempts, verified, (expires_at <= NOW()) AS expired
     FROM signup_email_otps WHERE email = $1`,
    [storageKey]
  );

  if (!row) {
    return { ok: false, error: "Please request an OTP first." };
  }
  if (row.expired) {
    return { ok: false, error: "OTP has expired. Please request a new code." };
  }
  if (row.attempts >= 5) {
    return {
      ok: false,
      error: "Too many incorrect OTP attempts. Please request a new OTP.",
    };
  }

  if (hashOtp(params.otp) !== row.otp_hash) {
    await query(
      `UPDATE signup_email_otps SET attempts = attempts + 1 WHERE email = $1`,
      [storageKey]
    );
    return { ok: false, error: "Invalid 6-digit OTP code." };
  }

  await query(
    `UPDATE signup_email_otps SET verified = TRUE WHERE email = $1`,
    [storageKey]
  );
  return { ok: true };
}

export async function consumeVerifiedSignupOtp(
  email: string,
  scope: OtpVerificationScope = "signup"
): Promise<boolean> {
  await ensureSignupOtpTable();
  const storageKey = getOtpStorageKey(email, scope);
  const row = await queryOne<{ verified: boolean; expired: boolean }>(
    `SELECT verified, (expires_at <= NOW()) AS expired
     FROM signup_email_otps WHERE email = $1`,
    [storageKey]
  );
  if (!row || !row.verified || row.expired) return false;
  await query(`DELETE FROM signup_email_otps WHERE email = $1`, [storageKey]);
  return true;
}
