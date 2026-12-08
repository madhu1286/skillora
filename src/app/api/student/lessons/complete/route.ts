import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";
import {
  checkCourseCertificateEligibility,
  issueCourseCertificate,
} from "@/lib/certificates/generator";

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(["student", "admin"]);
    const { lessonId, courseId, completed } = await req.json();

    if (!lessonId || !courseId) {
      return NextResponse.json({ error: "lessonId and courseId required" }, { status: 400 });
    }

    await query(
      `INSERT INTO lesson_progress (user_id, lesson_id, course_id, completed, completed_at, updated_at)
       VALUES ($1, $2, $3, $4, CASE WHEN $4 THEN NOW() ELSE NULL END, NOW())
       ON CONFLICT (user_id, lesson_id)
       DO UPDATE SET completed = $4, completed_at = CASE WHEN $4 THEN NOW() ELSE NULL END, updated_at = NOW()`,
      [user.id, lessonId, courseId, completed !== false]
    );

    const stats = await queryOne<{ total: string; done: string }>(
      `SELECT
         COUNT(l.id)::text AS total,
         COUNT(CASE WHEN lp.completed = TRUE THEN 1 END)::text AS done
       FROM course_modules m
       JOIN lessons l ON l.module_id = m.id
       LEFT JOIN lesson_progress lp ON lp.lesson_id = l.id AND lp.user_id = $1
       WHERE m.course_id = $2`,
      [user.id, courseId]
    );

    const total = parseInt(stats?.total || "1", 10);
    const done = parseInt(stats?.done || "0", 10);
    const progress = total > 0 ? Math.round((done / total) * 100) : 0;

    await query(
      `UPDATE enrollments SET progress_percent = $1, updated_at = NOW() WHERE user_id = $2 AND course_id = $3`,
      [progress, user.id, courseId]
    );

    if (completed !== false) {
      await query(
        `UPDATE student_profiles SET skill_points = skill_points + 15, updated_at = NOW() WHERE user_id = $1`,
        [user.id]
      );
    }

    const eligibility = await checkCourseCertificateEligibility(user.id, courseId);
    let issuedCertificate = null;
    if (eligibility.eligible) {
      await query(
        `UPDATE enrollments
         SET status = 'completed', completed_at = COALESCE(completed_at, NOW()), updated_at = NOW()
         WHERE user_id = $1 AND course_id = $2`,
        [user.id, courseId]
      );
      issuedCertificate = await issueCourseCertificate({
        userId: user.id,
        courseId,
      });
    }

    return NextResponse.json({
      progressPercent: progress,
      lessonsCompleted: done,
      totalLessons: total,
      eligibility,
      issuedCertificate,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update lesson progress" }, { status: 500 });
  }
}
