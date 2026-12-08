import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query, queryOne } from "@/lib/db";
import { AuthError, hashPassword, requireRole } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit";
import { createNotification, sendEmail } from "@/lib/notifications";
import { getSupabaseAdminClient } from "@/lib/supabase";
import { slugify } from "@/lib/utils";

const createUserSchema = z.object({
  fullName: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(["admin", "student", "faculty", "mentor", "staff"]),
  phone: z.string().optional(),
  collegeName: z.string().optional(),
  qualification: z.string().optional(),
  specialization: z.string().optional(),
  experienceYears: z.number().optional(),
});

const patchUserSchema = z.object({
  userId: z.string().uuid(),
  status: z.enum(["active", "suspended"]).optional(),
  role: z.enum(["admin", "student", "faculty", "mentor", "staff"]).optional(),
  fullName: z.string().min(2).optional(),
  phone: z.string().optional(),
});

const deleteUserSchema = z.object({
  userId: z.string().uuid(),
});

export async function POST(req: NextRequest) {
  try {
    const admin = await requireRole(["admin"]);
    const body = await req.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid user fields" },
        { status: 400 }
      );
    }

    const exists = await queryOne<{ id: string }>(
      `SELECT id FROM users WHERE LOWER(email) = LOWER($1)`,
      [parsed.data.email]
    );
    if (exists) {
      return NextResponse.json({ error: "Email already exists" }, { status: 409 });
    }

    const hash = await hashPassword(parsed.data.password);
    const avatar = `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(parsed.data.fullName)}`;

    const user = await queryOne<{ id: string }>(
      `INSERT INTO users (email, password_hash, full_name, role, status, email_verified, phone, avatar_url)
       VALUES ($1, $2, $3, $4, 'active', TRUE, $5, $6) RETURNING id`,
      [
        parsed.data.email.toLowerCase(),
        hash,
        parsed.data.fullName,
        parsed.data.role,
        parsed.data.phone ?? null,
        avatar,
      ]
    );

    const uid = user!.id;
    if (parsed.data.role === "student") {
      await query(
        `INSERT INTO student_profiles (user_id, college_name) VALUES ($1, $2)`,
        [uid, parsed.data.collegeName ?? null]
      );
      await query(
        `INSERT INTO student_portfolios (user_id, slug, headline) VALUES ($1, $2, $3)`,
        [uid, `${slugify(parsed.data.fullName)}-${uid.slice(0, 6)}`, `${parsed.data.fullName} — Grindit Up`]
      );
    } else if (parsed.data.role === "faculty") {
      await query(
        `INSERT INTO faculty_profiles (user_id, qualification, experience_years, specialization)
         VALUES ($1, $2, $3, $4)`,
        [
          uid,
          parsed.data.qualification || "Faculty Instructor",
          parsed.data.experienceYears ?? 5,
          parsed.data.specialization || "Courses, Internships & Workshops",
        ]
      );
      await query(
        `INSERT INTO staff_profiles (user_id, title, qualification, experience_years, specialization)
         VALUES ($1, 'Faculty Instructor', $2, $3, $4)`,
        [
          uid,
          parsed.data.qualification || "Faculty Instructor",
          parsed.data.experienceYears ?? 5,
          parsed.data.specialization || "Courses, Internships & Workshops",
        ]
      );
      await query(
        `INSERT INTO mentors (user_id, display_name, photo_url, qualification, experience_years, specialization)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (user_id) DO NOTHING`,
        [
          uid,
          parsed.data.fullName,
          avatar,
          parsed.data.qualification || "College Faculty & Mentor",
          parsed.data.experienceYears ?? 5,
          parsed.data.specialization || "Courses, Internships & Mentorship",
        ]
      );
    } else if (parsed.data.role === "mentor") {
      await query(
        `INSERT INTO mentors (user_id, display_name, photo_url, qualification, experience_years, specialization)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          uid,
          parsed.data.fullName,
          avatar,
          parsed.data.qualification || "Student Progress Mentor",
          parsed.data.experienceYears ?? 3,
          parsed.data.specialization || "Progress & Assignment Mentorship",
        ]
      );
    } else if (parsed.data.role === "staff") {
      await query(
        `INSERT INTO staff_profiles (user_id, title, qualification, experience_years, specialization)
         VALUES ($1, 'Course Instructor', $2, $3, $4)`,
        [
          uid,
          parsed.data.qualification || "Senior Instructor",
          parsed.data.experienceYears ?? 5,
          parsed.data.specialization || "Computer Science",
        ]
      );
    }

    await logAudit({
      actorId: admin.id,
      actorRole: admin.role,
      action: "USER_CREATED",
      entityType: "user",
      entityId: uid,
      details: { email: parsed.data.email, role: parsed.data.role },
    });

    return NextResponse.json({ id: uid, message: "User created successfully" }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to create user" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireRole(["admin"]);
    const body = await req.json();
    const parsed = patchUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
    }

    const { userId, status, role, fullName, phone } = parsed.data;
    const prev = await queryOne<{
      email: string;
      full_name: string;
      role: string;
      status: string;
    }>(`SELECT email, full_name, role, status FROM users WHERE id = $1`, [userId]);

    await query(
      `UPDATE users
       SET status = COALESCE($1, status),
           role = COALESCE($2, role),
           full_name = COALESCE($3, full_name),
           phone = COALESCE($4, phone),
           updated_at = NOW()
       WHERE id = $5`,
      [status ?? null, role ?? null, fullName ?? null, phone ?? null, userId]
    );

    if (prev && prev.status === "pending_verification" && status === "active") {
      await createNotification({
        userId,
        title: "Account Verified & Approved!",
        message: `Your ${prev.role} account has been verified by Admin. You can now sign in.`,
        type: "success",
        linkUrl: "/login",
      });
      await sendEmail({
        to: prev.email,
        subject: `Grindit Up ${prev.role.toUpperCase()} Account Approved`,
        templateName: "account_verified",
        html: `<h2>Congratulations, ${prev.full_name}!</h2><p>Your Grindit Up <strong>${prev.role}</strong> account has been verified and approved by an Administrator. You can now sign in with your registered password.</p>`,
      });
    }

    if (role === "mentor" || role === "faculty" || (prev?.role === "faculty" && status === "active")) {
      const u = await queryOne<{ full_name: string; avatar_url: string | null; role: string }>(
        `SELECT full_name, avatar_url, role FROM users WHERE id = $1`,
        [userId]
      );
      if (u) {
        await query(
          `INSERT INTO mentors (user_id, display_name, photo_url, qualification, specialization)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (user_id) DO NOTHING`,
          [
            userId,
            u.full_name,
            u.avatar_url,
            u.role === "faculty" ? "College Faculty & Mentor" : "Student Mentor",
            "Progress & Assignment Tracking",
          ]
        );
      }
    }

    await logAudit({
      actorId: admin.id,
      actorRole: admin.role,
      action: status === "suspended" ? "USER_SUSPENDED" : "USER_UPDATED",
      entityType: "user",
      entityId: userId,
      details: { status, role, fullName },
    });

    return NextResponse.json({ message: "User updated" });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update user" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const admin = await requireRole(["admin"]);
    const body = await req.json();
    const parsed = deleteUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Valid userId is required" }, { status: 400 });
    }

    const { userId } = parsed.data;
    if (userId === admin.id) {
      return NextResponse.json(
        { error: "You cannot delete your own active Admin account." },
        { status: 400 }
      );
    }

    const target = await queryOne<{
      id: string;
      email: string;
      full_name: string;
      role: string;
    }>(`SELECT id, email, full_name, role FROM users WHERE id = $1`, [userId]);

    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (target.role === "admin") {
      const otherAdmins = await queryOne<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM users WHERE role = 'admin' AND status = 'active' AND id <> $1`,
        [userId]
      );
      if ((otherAdmins?.cnt ?? 0) < 1) {
        return NextResponse.json(
          { error: "Cannot delete the last active Admin account." },
          { status: 400 }
        );
      }
    }

    await query(`DELETE FROM users WHERE id = $1`, [userId]);

    // Remove matching Supabase Auth user if configured
    const supabaseAdmin = getSupabaseAdminClient();
    if (supabaseAdmin) {
      try {
        const { data: listData } = await supabaseAdmin.auth.admin.listUsers({
          page: 1,
          perPage: 1000,
        });
        const authUser = listData?.users?.find(
          (u) => (u.email || "").toLowerCase() === target.email.toLowerCase()
        );
        if (authUser) {
          await supabaseAdmin.auth.admin.deleteUser(authUser.id);
        }
      } catch {
        // Non-blocking; DB user already deleted
      }
    }

    await logAudit({
      actorId: admin.id,
      actorRole: admin.role,
      action: "USER_DELETED",
      entityType: "user",
      entityId: userId,
      details: { email: target.email, fullName: target.full_name, role: target.role },
    });

    return NextResponse.json({
      message: `${target.full_name} (${target.email}) deleted permanently.`,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Delete user error:", err);
    return NextResponse.json({ error: "Failed to delete user" }, { status: 500 });
  }
}
