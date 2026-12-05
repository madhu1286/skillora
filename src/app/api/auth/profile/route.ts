import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query, queryOne } from "@/lib/db";
import { AuthError, requireUser } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit";

const updateProfileSchema = z.object({
  fullName: z.string().min(2, "Name must be at least 2 characters"),
  phone: z.string().max(30).optional().nullable(),
  avatarUrl: z.string().optional().nullable(),
  twoFactorResetEnabled: z.boolean().optional(),
  // Role-specific extra details
  collegeName: z.string().optional().nullable(),
  rollNumber: z.string().optional().nullable(),
  place: z.string().optional().nullable(),
  state: z.string().optional().nullable(),
  pincode: z.string().optional().nullable(),
  academicYear: z.string().optional().nullable(),
  currentSemester: z.string().optional().nullable(),
  headline: z.string().optional().nullable(),
  bio: z.string().optional().nullable(),
  linkedinUrl: z.string().optional().nullable(),
  githubUrl: z.string().optional().nullable(),
  qualification: z.string().optional().nullable(),
  experienceYears: z.coerce.number().min(0).max(70).optional().nullable(),
  specialization: z.string().optional().nullable(),
  department: z.string().optional().nullable(),
  title: z.string().optional().nullable(),
  availabilityStatus: z.enum(["available", "limited", "unavailable"]).optional().nullable(),
});

export async function GET() {
  try {
    const user = await requireUser();
    let extra: Record<string, unknown> = {};

    if (user.role === "student") {
      const sp = await queryOne<Record<string, unknown>>(
        `SELECT college_name, roll_number, place, state, pincode, academic_year,
                current_semester, headline, bio, linkedin_url, github_url
         FROM student_profiles WHERE user_id = $1`,
        [user.id]
      );
      extra = sp || {};
    } else if (user.role === "faculty" || user.role === "mentor") {
      const fp = await queryOne<Record<string, unknown>>(
        `SELECT COALESCE(fp.qualification, m.qualification) AS qualification,
                COALESCE(fp.experience_years, m.experience_years, 0) AS experience_years,
                COALESCE(fp.specialization, m.specialization) AS specialization,
                COALESCE(fp.bio, m.bio) AS bio,
                fp.department,
                m.availability_status
         FROM users u
         LEFT JOIN faculty_profiles fp ON fp.user_id = u.id
         LEFT JOIN mentors m ON m.user_id = u.id
         WHERE u.id = $1`,
        [user.id]
      );
      extra = fp || {};
    } else if (user.role === "staff") {
      const stp = await queryOne<Record<string, unknown>>(
        `SELECT title, qualification, experience_years, specialization, bio, department
         FROM staff_profiles WHERE user_id = $1`,
        [user.id]
      );
      extra = stp || {};
    }

    return NextResponse.json({ user, extra });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load profile" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = await req.json();
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid profile details" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const avatarUrl =
      d.avatarUrl && d.avatarUrl.trim()
        ? d.avatarUrl.trim()
        : `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(d.fullName)}`;

    const updatedUser = await queryOne(
      `UPDATE users
       SET full_name = $1,
           phone = $2,
           avatar_url = $3,
           two_factor_reset_enabled = COALESCE($4, two_factor_reset_enabled),
           updated_at = NOW()
       WHERE id = $5
       RETURNING id, email, full_name, role, status, email_verified, avatar_url, phone, two_factor_reset_enabled`,
      [
        d.fullName.trim(),
        d.phone?.trim() || null,
        avatarUrl,
        d.twoFactorResetEnabled ?? null,
        user.id,
      ]
    );

    if (user.role === "student") {
      await query(
        `INSERT INTO student_profiles (
           user_id, college_name, roll_number, place, state, pincode,
           academic_year, current_semester, headline, bio, linkedin_url, github_url
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
         ON CONFLICT (user_id) DO UPDATE SET
           college_name = COALESCE($2, student_profiles.college_name),
           roll_number = COALESCE($3, student_profiles.roll_number),
           place = COALESCE($4, student_profiles.place),
           state = COALESCE($5, student_profiles.state),
           pincode = COALESCE($6, student_profiles.pincode),
           academic_year = COALESCE($7, student_profiles.academic_year),
           current_semester = COALESCE($8, student_profiles.current_semester),
           headline = COALESCE($9, student_profiles.headline),
           bio = COALESCE($10, student_profiles.bio),
           linkedin_url = COALESCE($11, student_profiles.linkedin_url),
           github_url = COALESCE($12, student_profiles.github_url),
           updated_at = NOW()`,
        [
          user.id,
          d.collegeName ?? null,
          d.rollNumber ?? null,
          d.place ?? null,
          d.state ?? null,
          d.pincode ?? null,
          d.academicYear ?? null,
          d.currentSemester ?? null,
          d.headline ?? null,
          d.bio ?? null,
          d.linkedinUrl ?? null,
          d.githubUrl ?? null,
        ]
      );
    } else if (user.role === "faculty" || user.role === "mentor") {
      await query(
        `INSERT INTO faculty_profiles (user_id, qualification, experience_years, specialization, bio, department)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (user_id) DO UPDATE SET
           qualification = COALESCE($2, faculty_profiles.qualification),
           experience_years = COALESCE($3, faculty_profiles.experience_years),
           specialization = COALESCE($4, faculty_profiles.specialization),
           bio = COALESCE($5, faculty_profiles.bio),
           department = COALESCE($6, faculty_profiles.department),
           updated_at = NOW()`,
        [
          user.id,
          d.qualification ?? null,
          d.experienceYears ?? 0,
          d.specialization ?? null,
          d.bio ?? null,
          d.department ?? null,
        ]
      );
      if (user.role === "mentor") {
        await query(
          `INSERT INTO mentors (user_id, display_name, photo_url, qualification, experience_years, specialization, bio, availability_status)
           VALUES ($8, $1, $2, COALESCE($3, 'Student Mentor'), COALESCE($4, 0), COALESCE($5, 'Student Mentorship'), $6, COALESCE($7, 'available'))
           ON CONFLICT (user_id) DO UPDATE SET
             display_name = $1,
             photo_url = $2,
             qualification = COALESCE($3, mentors.qualification),
             experience_years = COALESCE($4, mentors.experience_years),
             specialization = COALESCE($5, mentors.specialization),
             bio = COALESCE($6, mentors.bio),
             availability_status = COALESCE($7, mentors.availability_status),
             updated_at = NOW()`,
          [
            d.fullName.trim(),
            avatarUrl,
            d.qualification ?? null,
            d.experienceYears ?? null,
            d.specialization ?? null,
            d.bio ?? null,
            d.availabilityStatus ?? null,
            user.id,
          ]
        );
      }
    } else if (user.role === "staff") {
      await query(
        `INSERT INTO staff_profiles (user_id, title, qualification, experience_years, specialization, bio, department)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (user_id) DO UPDATE SET
           title = COALESCE($2, staff_profiles.title),
           qualification = COALESCE($3, staff_profiles.qualification),
           experience_years = COALESCE($4, staff_profiles.experience_years),
           specialization = COALESCE($5, staff_profiles.specialization),
           bio = COALESCE($6, staff_profiles.bio),
           department = COALESCE($7, staff_profiles.department),
           updated_at = NOW()`,
        [
          user.id,
          d.title ?? null,
          d.qualification ?? null,
          d.experienceYears ?? 0,
          d.specialization ?? null,
          d.bio ?? null,
          d.department ?? null,
        ]
      );
    }

    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "PROFILE_UPDATED",
      entityType: "user",
      entityId: user.id,
      details: { fullName: d.fullName, phone: d.phone },
    });

    return NextResponse.json({
      user: updatedUser,
      message: "Profile details saved!",
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Profile update error:", err);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}
