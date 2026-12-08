import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { queryOne } from "@/lib/db";
import {
  setSessionCookie,
  signSessionToken,
  verifyPassword,
} from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { logAudit } from "@/lib/audit";
import type { UserRole, UserStatus } from "@/types";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  loginPortal: z.enum(["student", "admin", "faculty", "mentor", "faculty_mentor"]).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = checkRateLimit(`login:${ip}`, 30, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait a minute." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Valid email and password are required." },
        { status: 400 }
      );
    }

    const user = await queryOne<{
      id: string;
      email: string;
      password_hash: string;
      full_name: string;
      role: UserRole;
      status: UserStatus;
      email_verified: boolean;
      avatar_url: string | null;
      phone: string | null;
    }>(
      `SELECT id, email, password_hash, full_name, role, status, email_verified, avatar_url, phone
       FROM users WHERE LOWER(email) = LOWER($1)`,
      [parsed.data.email]
    );

    if (!user) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const ok = await verifyPassword(parsed.data.password, user.password_hash);
    if (!ok) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    if (user.status === "suspended") {
      return NextResponse.json(
        { error: "Your account has been suspended. Contact Grindit Up Admin." },
        { status: 403 }
      );
    }

    if (user.status === "pending_verification") {
      return NextResponse.json(
        {
          error:
            "Your Faculty/Mentor account is pending Admin verification. You can sign in once an Admin approves your request.",
        },
        { status: 403 }
      );
    }

    // Enforce selected login portal section when specified
    const portal = parsed.data.loginPortal;
    const roleTabName =
      user.role === "admin"
        ? "Admin Login"
        : user.role === "mentor"
        ? "Mentor Login"
        : user.role === "faculty" || user.role === "staff"
        ? "Faculty Login"
        : "Student Login";

    if (portal === "student" && user.role !== "student") {
      return NextResponse.json(
        {
          error: `This account has role "${user.role}". Please use the ${roleTabName} tab.`,
        },
        { status: 403 }
      );
    }
    if (portal === "admin" && user.role !== "admin") {
      return NextResponse.json(
        {
          error: `This account has role "${user.role}". Please use the ${roleTabName} tab.`,
        },
        { status: 403 }
      );
    }
    if (portal === "faculty" && !["faculty", "staff"].includes(user.role)) {
      return NextResponse.json(
        {
          error: `This account has role "${user.role}". Please use the ${roleTabName} tab.`,
        },
        { status: 403 }
      );
    }
    if (portal === "mentor" && !["mentor", "faculty", "staff"].includes(user.role)) {
      return NextResponse.json(
        {
          error: `This account has role "${user.role}". Please use the ${roleTabName} tab.`,
        },
        { status: 403 }
      );
    }
    if (
      portal === "faculty_mentor" &&
      !["faculty", "mentor", "staff"].includes(user.role)
    ) {
      return NextResponse.json(
        {
          error: `This account has role "${user.role}". Please use the ${roleTabName} tab.`,
        },
        { status: 403 }
      );
    }

    const token = await signSessionToken({
      userId: user.id,
      role: user.role,
      email: user.email,
    });
    await setSessionCookie(token);

    void logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "USER_LOGIN",
      entityType: "user",
      entityId: user.id,
      ipAddress: ip,
    }).catch(() => {});

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        role: user.role,
        status: user.status,
        email_verified: user.email_verified,
        avatar_url: user.avatar_url,
        phone: user.phone,
      },
      redirectTo:
        portal === "mentor"
          ? "/mentor"
          : portal === "faculty"
          ? "/faculty"
          : `/${user.role}`,
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { error: "Internal server error during login." },
      { status: 500 }
    );
  }
}
