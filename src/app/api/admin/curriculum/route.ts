import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query, queryOne } from "@/lib/db";
import { requireRole, AuthError } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit";
import { revalidatePublicPages } from "@/lib/cache";
import { assertMentorAvailableForCourse } from "@/lib/mentors/availability";
import {
  curriculumPayloadSchema,
  getCourseCurriculum,
  saveCourseCurriculum,
} from "@/lib/courses/curriculum";

const putCurriculumSchema = curriculumPayloadSchema.extend({
  courseId: z.string().uuid("Valid courseId is required"),
  mentorId: z.string().uuid().optional().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    await requireRole(["admin", "faculty"]);
    const courseId = req.nextUrl.searchParams.get("courseId");
    if (!courseId) {
      return NextResponse.json({ error: "courseId query parameter is required" }, { status: 400 });
    }
    const curriculum = await getCourseCurriculum(courseId);
    if (!curriculum) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }
    const cm = await queryOne<{ mentor_id: string }>(
      `SELECT mentor_id FROM course_mentors WHERE course_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [courseId]
    );
    return NextResponse.json({ curriculum, mentorId: cm?.mentor_id || "" });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load curriculum" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const actor = await requireRole(["admin", "faculty"]);
    const body = await req.json();
    const parsed = putCurriculumSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid curriculum payload" },
        { status: 400 }
      );
    }

    const { courseId, mentorId, ...curriculum } = parsed.data;
    if (mentorId) {
      const check = await assertMentorAvailableForCourse(mentorId, courseId);
      if (!check.allowed) {
        return NextResponse.json({ error: check.reason }, { status: 409 });
      }
    }
    await saveCourseCurriculum(courseId, curriculum, actor.id, true);

    if (mentorId !== undefined) {
      await query(`DELETE FROM course_mentors WHERE course_id = $1`, [courseId]);
      if (mentorId) {
        await query(
          `INSERT INTO course_mentors (course_id, mentor_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [courseId, mentorId]
        );
        await query(
          `UPDATE enrollments
           SET assigned_mentor_id = $1, preferred_mentor_id = $1, updated_at = NOW()
           WHERE course_id = $2`,
          [mentorId, courseId]
        );
      } else {
        await query(
          `UPDATE enrollments
           SET assigned_mentor_id = NULL, preferred_mentor_id = NULL, updated_at = NOW()
           WHERE course_id = $1`,
          [courseId]
        );
      }
    }

    await logAudit({
      actorId: actor.id,
      actorRole: actor.role,
      action: "COURSE_CURRICULUM_UPDATED",
      entityType: "course",
      entityId: courseId,
      details: {
        moduleCount: Math.max(curriculum.moduleCount ?? 0, curriculum.modules.length),
        mentorId: mentorId ?? null,
      },
    });

    revalidatePublicPages();

    const updated = await getCourseCurriculum(courseId);
    const cm = await queryOne<{ mentor_id: string }>(
      `SELECT mentor_id FROM course_mentors WHERE course_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [courseId]
    );
    return NextResponse.json({
      message: "Course modules & mentor saved",
      curriculum: updated,
      mentorId: cm?.mentor_id || "",
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[admin/curriculum] error:", err);
    return NextResponse.json({ error: "Failed to update curriculum" }, { status: 500 });
  }
}
