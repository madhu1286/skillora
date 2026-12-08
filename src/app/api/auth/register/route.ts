import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureFacultyVerificationColumns, query, queryOne } from "@/lib/db";
import {
  hashPassword,
  setSessionCookie,
  signSessionToken,
} from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { createNotification, sendEmail } from "@/lib/notifications";
import { logAudit } from "@/lib/audit";
import { ensureSupabaseAuthUser } from "@/lib/supabase";
import {
  consumeVerifiedSignupOtp,
  isDisposableEmailDomain,
  verifySignupOtpCode,
} from "@/lib/auth/signup-otp";
import { getAppUrl, slugify } from "@/lib/utils";

const registerSchema = z.object({
  accountType: z.enum(["student", "faculty", "mentor"]).default("student"),
  fullName: z.string().min(2, "Full name is required"),
  email: z.string().email("Valid email is required"),
  password: z.string().min(8, "Password must be at least 8 characters"),
  phone: z.string().min(7, "Phone number is required").optional(),
  collegeName: z.string().optional(),
  place: z.string().optional(),
  state: z.string().optional(),
  qualification: z.string().optional(),
  specialization: z.string().optional(),
  experienceYears: z.coerce.number().min(0).max(70).optional(),
  institutionName: z.string().optional(),
  idCardUrl: z.string().optional(),
  emailOtp: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = checkRateLimit(`register:${ip}`, 20, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many registration attempts. Please try again shortly." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    if (isDisposableEmailDomain(email)) {
      return NextResponse.json(
        {
          error:
            "Temporary or fake email domains are not allowed. Please use your real Gmail or institutional email.",
        },
        { status: 400 }
      );
    }

    const existing = await queryOne<{ id: string }>(
      `SELECT id FROM users WHERE LOWER(email) = LOWER($1)`,
      [email]
    );
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    // Enforce Gmail / Email OTP verification before creating account
    let otpVerified = await consumeVerifiedSignupOtp(email);
    if (!otpVerified && parsed.data.emailOtp?.trim()) {
      const check = await verifySignupOtpCode({
        email,
        otp: parsed.data.emailOtp.trim(),
      });
      if (!check.ok) {
        return NextResponse.json(
          { error: check.error || "Invalid email OTP code." },
          { status: 400 }
        );
      }
      otpVerified = await consumeVerifiedSignupOtp(email);
    }
    if (!otpVerified) {
      return NextResponse.json(
        {
          error:
            "Please verify your Gmail/email with the 6-digit OTP before creating your account.",
        },
        { status: 403 }
      );
    }

    const role = parsed.data.accountType;
    if (role === "faculty" && !parsed.data.idCardUrl?.trim()) {
      return NextResponse.json(
        {
          error:
            "Please upload your Institution ID Card so an Admin can verify your faculty account.",
        },
        { status: 400 }
      );
    }

    // Students activate immediately; Faculty and Mentor accounts require Admin verification!
    const requiresAdminVerification = role === "faculty" || role === "mentor";
    const status = requiresAdminVerification ? "pending_verification" : "active";

    const passwordHash = await hashPassword(parsed.data.password);
    const verificationToken = crypto.randomBytes(24).toString("hex");
    const avatarUrl = `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(parsed.data.fullName)}&backgroundColor=${
      role === "student" ? "0891b2" : role === "faculty" ? "4c1d95" : "0f766e"
    }`;

    const user = await queryOne<{
      id: string;
      email: string;
      full_name: string;
      role: "student" | "faculty" | "mentor";
      status: "active" | "pending_verification";
      email_verified: boolean;
      avatar_url: string;
      phone: string | null;
    }>(
      `INSERT INTO users (email, password_hash, full_name, role, status, email_verified, verification_token, avatar_url, phone)
       VALUES ($1, $2, $3, $4, $5, TRUE, $6, $7, $8)
       RETURNING id, email, full_name, role, status, email_verified, avatar_url, phone`,
      [
        email,
        passwordHash,
        parsed.data.fullName,
        role,
        status,
        verificationToken,
        avatarUrl,
        parsed.data.phone ?? null,
      ]
    );

    if (!user) throw new Error("Failed to create user");

    await ensureSupabaseAuthUser({
      email: user.email,
      fullName: user.full_name,
      role,
      password: parsed.data.password,
    });

    if (role === "student") {
      await query(
        `INSERT INTO student_profiles (user_id, college_name, place, state)
         VALUES ($1, $2, $3, $4)`,
        [
          user.id,
          parsed.data.collegeName ?? null,
          parsed.data.place ?? null,
          parsed.data.state ?? null,
        ]
      );
      const portfolioSlug = `${slugify(parsed.data.fullName)}-${user.id.slice(0, 6)}`;
      await query(
        `INSERT INTO student_portfolios (user_id, slug, headline, is_public)
         VALUES ($1, $2, $3, TRUE)`,
        [user.id, portfolioSlug, `${parsed.data.fullName} — Grindit Up Learner`]
      );

      const token = await signSessionToken({
        userId: user.id,
        role: "student",
        email: user.email,
      });
      await setSessionCookie(token);

      const verifyUrl = `${getAppUrl()}/api/auth/verify-email?token=${verificationToken}`;
      await sendEmail({
        to: user.email,
        subject: "Welcome to Grindit Up — Verify Your Email",
        templateName: "registration_verification",
        html: `
          <h2>Welcome to Grindit Up, ${user.full_name}!</h2>
          <p>Your student account has been created. Please verify your email address:</p>
          <p><a href="${verifyUrl}">Verify Email Address</a></p>
        `,
        payload: { verifyUrl },
      });

      await createNotification({
        userId: user.id,
        title: "Welcome to Grindit Up!",
        message: "Complete your profile and explore courses, internships, and workshops.",
        type: "success",
        linkUrl: "/student",
      });

      return NextResponse.json(
        { user, pendingApproval: false, redirectTo: "/student" },
        { status: 201 }
      );
    }

    // Faculty or Mentor registration: store credentials & wait for Admin acceptance
    if (role === "faculty") {
      await ensureFacultyVerificationColumns();
      await query(
        `INSERT INTO faculty_profiles (user_id, institution_name, id_card_url, qualification, experience_years, specialization)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          user.id,
          parsed.data.institutionName?.trim() || null,
          parsed.data.idCardUrl?.trim() || null,
          parsed.data.qualification || "Faculty Instructor",
          parsed.data.experienceYears ?? 0,
          parsed.data.specialization || "Courses, Internships & Workshops",
        ]
      );
      await query(
        `INSERT INTO staff_profiles (user_id, title, qualification, experience_years, specialization)
         VALUES ($1, 'Faculty Instructor', $2, $3, $4)`,
        [
          user.id,
          parsed.data.qualification || "Faculty Instructor",
          parsed.data.experienceYears ?? 0,
          parsed.data.specialization || "Courses, Internships & Workshops",
        ]
      );
      await query(
        `INSERT INTO mentors (user_id, display_name, photo_url, qualification, experience_years, specialization)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (user_id) DO NOTHING`,
        [
          user.id,
          parsed.data.fullName,
          avatarUrl,
          parsed.data.qualification || "College Faculty & Mentor",
          parsed.data.experienceYears ?? 0,
          parsed.data.specialization || "Student Progress & Course Mentorship",
        ]
      );
    } else if (role === "mentor") {
      await query(
        `INSERT INTO mentors (user_id, display_name, photo_url, qualification, experience_years, specialization)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          user.id,
          parsed.data.fullName,
          avatarUrl,
          parsed.data.qualification || "Student Mentor",
          parsed.data.experienceYears ?? 0,
          parsed.data.specialization || "Progress & Assignment Tracking",
        ]
      );
    }

    const admins = await query<{ id: string; email: string }>(
      `SELECT id, email FROM users WHERE role = 'admin' AND status = 'active'`
    );
    for (const adm of admins.rows) {
      await createNotification({
        userId: adm.id,
        title: `New ${role.toUpperCase()} Verification Request`,
        message: `${user.full_name} (${user.email}) requested a ${role} account and is waiting for Admin verification.`,
        type: "warning",
        linkUrl: "/admin",
      });
    }

    await logAudit({
      actorId: user.id,
      actorRole: role,
      action: "ACCOUNT_PENDING_ADMIN_VERIFICATION",
      entityType: "user",
      entityId: user.id,
      details: { email: user.email, role },
    });

    return NextResponse.json(
      {
        user,
        pendingApproval: true,
        message: `Your ${role} account request has been submitted. An Admin must verify and approve your account before you can sign in.`,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "Unable to complete registration." },
      { status: 500 }
    );
  }
}
