import crypto from "node:crypto";
import { query, queryOne } from "@/lib/db";
import { hashPassword } from "@/lib/auth/session";
import { isDisposableEmailDomain } from "@/lib/auth/signup-otp";
import { createNotification } from "@/lib/notifications";
import { logAudit } from "@/lib/audit";
import { slugify } from "@/lib/utils";
import type { UserRole, UserStatus } from "@/types";

export type StudentOAuthProvider = "google" | "github" | "microsoft";

export class OAuthStudentError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function findOrCreateOAuthStudent(params: {
  email: string;
  fullName?: string | null;
  avatarUrl?: string | null;
  provider: StudentOAuthProvider;
}) {
  const email = params.email.trim().toLowerCase();
  if (!email || !email.includes("@")) {
    throw new OAuthStudentError("A valid email address was not returned by the OAuth provider.", 400);
  }

  if (isDisposableEmailDomain(email)) {
    throw new OAuthStudentError(
      "Temporary or disposable email domains are not allowed for Student accounts.",
      400
    );
  }

  const existing = await queryOne<{
    id: string;
    email: string;
    full_name: string;
    role: UserRole;
    status: UserStatus;
    email_verified: boolean;
    avatar_url: string | null;
    phone: string | null;
  }>(
    `SELECT id, email, full_name, role, status, email_verified, avatar_url, phone
     FROM users WHERE LOWER(email) = LOWER($1)`,
    [email]
  );

  if (existing) {
    if (existing.role !== "student") {
      throw new OAuthStudentError(
        `Account "${email}" is registered as ${existing.role.toUpperCase()}. Google, GitHub, and Microsoft sign-in is only allowed for Student accounts.`,
        403
      );
    }
    if (existing.status === "suspended") {
      throw new OAuthStudentError(
        "Your account has been suspended. Please contact Grindit Up Admin.",
        403
      );
    }

    const updated = await queryOne<{
      id: string;
      email: string;
      full_name: string;
      role: UserRole;
      status: UserStatus;
      email_verified: boolean;
      avatar_url: string | null;
      phone: string | null;
    }>(
      `UPDATE users
       SET email_verified = TRUE,
           avatar_url = COALESCE(avatar_url, NULLIF($1, '')),
           updated_at = NOW()
       WHERE id = $2
       RETURNING id, email, full_name, role, status, email_verified, avatar_url, phone`,
      [params.avatarUrl?.trim() || "", existing.id]
    );

    await logAudit({
      actorId: existing.id,
      actorRole: "student",
      action: "STUDENT_OAUTH_LOGIN",
      entityType: "user",
      entityId: existing.id,
      details: { provider: params.provider, email },
    });

    return { user: updated || existing, isNewUser: false };
  }

  const displayName =
    params.fullName?.trim() ||
    email
      .split("@")[0]
      .replace(/[._-]+/g, " ")
      .trim() ||
    "Student Learner";

  const randomPassword = crypto.randomBytes(24).toString("hex");
  const passwordHash = await hashPassword(randomPassword);
  const avatarUrl =
    params.avatarUrl?.trim() ||
    `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(displayName)}&backgroundColor=0891b2`;

  const created = await queryOne<{
    id: string;
    email: string;
    full_name: string;
    role: UserRole;
    status: UserStatus;
    email_verified: boolean;
    avatar_url: string | null;
    phone: string | null;
  }>(
    `INSERT INTO users (email, password_hash, full_name, role, status, email_verified, avatar_url)
     VALUES ($1, $2, $3, 'student', 'active', TRUE, $4)
     RETURNING id, email, full_name, role, status, email_verified, avatar_url, phone`,
    [email, passwordHash, displayName, avatarUrl]
  );

  if (!created) {
    throw new OAuthStudentError("Failed to create Student account", 500);
  }

  await query(
    `INSERT INTO student_profiles (user_id) VALUES ($1) ON CONFLICT (user_id) DO NOTHING`,
    [created.id]
  );

  const portfolioSlug = `${slugify(displayName) || "student"}-${created.id.slice(0, 6)}`;
  await query(
    `INSERT INTO student_portfolios (user_id, slug, headline, is_public)
     VALUES ($1, $2, $3, TRUE)
     ON CONFLICT (user_id) DO NOTHING`,
    [created.id, portfolioSlug, `${displayName} — Grindit Up Learner`]
  );

  await createNotification({
    userId: created.id,
    title: "Welcome to Grindit Up!",
    message: `Signed up as Student via ${params.provider.toUpperCase()}. Explore courses, internships, and workshops.`,
    type: "success",
    linkUrl: "/student",
  });

  await logAudit({
    actorId: created.id,
    actorRole: "student",
    action: "STUDENT_OAUTH_SIGNUP",
    entityType: "user",
    entityId: created.id,
    details: { provider: params.provider, email },
  });

  return { user: created, isNewUser: true };
}
