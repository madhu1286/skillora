import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";
import { createNotification } from "@/lib/notifications";
import { slugify } from "@/lib/utils";
import { revalidatePublicPages } from "@/lib/cache";

async function assertFacultyCourse(userId: string, role: string, courseId: string) {
  if (role === "admin") return;
  const course = await queryOne<{ instructor_id: string | null }>(
    `SELECT instructor_id FROM courses WHERE id = $1`,
    [courseId]
  );
  if (!course || course.instructor_id !== userId) {
    throw new AuthError("Forbidden: you can only teach courses assigned to you", 403);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(["faculty", "admin"]);
    const body = await req.json();
    const { action } = body;

    if (action === "create_module") {
      const { courseId, title, description } = body;
      await assertFacultyCourse(user.id, user.role, courseId);
      const maxOrd = await queryOne<{ m: number }>(
        `SELECT COALESCE(MAX(module_order), 0)::int AS m FROM course_modules WHERE course_id = $1`,
        [courseId]
      );
      await query(
        `INSERT INTO course_modules (course_id, module_order, title, description, introduction)
         VALUES ($1, $2, $3, $4, $4)`,
        [courseId, (maxOrd?.m ?? 0) + 1, title, description || ""]
      );
      return NextResponse.json({ message: "Course module created!" }, { status: 201 });
    }

    if (action === "create_lesson") {
      const { moduleId, title, lessonType, videoUrl, textContent, meetingLink } = body;
      const mod = await queryOne<{ course_id: string }>(
        `SELECT course_id FROM course_modules WHERE id = $1`,
        [moduleId]
      );
      if (!mod) return NextResponse.json({ error: "Module not found" }, { status: 404 });
      await assertFacultyCourse(user.id, user.role, mod.course_id);

      const maxOrd = await queryOne<{ m: number }>(
        `SELECT COALESCE(MAX(lesson_order), 0)::int AS m FROM lessons WHERE module_id = $1`,
        [moduleId]
      );
      await query(
        `INSERT INTO lessons (module_id, lesson_order, title, lesson_type, video_url, text_content, meeting_link)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          moduleId,
          (maxOrd?.m ?? 0) + 1,
          title,
          lessonType || "video",
          videoUrl || null,
          textContent || null,
          meetingLink || null,
        ]
      );
      return NextResponse.json({ message: "Lecture / lesson published!" }, { status: 201 });
    }

    if (action === "add_material") {
      const { moduleId, courseId, title, fileUrl } = body;
      await assertFacultyCourse(user.id, user.role, courseId);
      await query(
        `INSERT INTO learning_materials (module_id, course_id, title, material_type, file_url, uploaded_by)
         VALUES ($1, $2, $3, 'pdf', $4, $5)`,
        [
          moduleId,
          courseId,
          title,
          fileUrl || `/api/materials/sample-guide?topic=${encodeURIComponent(title)}`,
          user.id,
        ]
      );
      return NextResponse.json({ message: "Study material uploaded!" }, { status: 201 });
    }

    if (action === "create_assignment") {
      const { courseId, title, description, dueDate } = body;
      await assertFacultyCourse(user.id, user.role, courseId);
      await query(
        `INSERT INTO assignments (course_id, title, description, due_date, created_by)
         VALUES ($1, $2, $3, $4, $5)`,
        [courseId, title, description, dueDate || null, user.id]
      );
      const enrolled = await query<{ user_id: string }>(
        `SELECT user_id FROM enrollments WHERE course_id = $1 AND status = 'active'`,
        [courseId]
      );
      for (const st of enrolled.rows) {
        await createNotification({
          userId: st.user_id,
          title: "New Assignment Posted",
          message: `Faculty posted a new assignment: ${title}`,
          type: "info",
          linkUrl: "/student",
        });
      }
      return NextResponse.json({ message: "Assignment published!" }, { status: 201 });
    }

    if (action === "create_workshop") {
      const { title, description, workshopDate, durationMinutes, mode, meetingLink } = body;
      const slug = `${slugify(title)}-${Date.now().toString(36).slice(-4)}`;
      await query(
        `INSERT INTO workshops (title, slug, description, speaker_name, speaker_role, workshop_date, duration_minutes, mode, meeting_link, created_by)
         VALUES ($1, $2, $3, $4, 'Faculty Instructor', $5, $6, $7, $8, $9)`,
        [
          title,
          slug,
          description || title,
          user.full_name,
          workshopDate,
          Number(durationMinutes || 90),
          mode || "online",
          meetingLink || "https://meet.grinditup.edu/workshop-live",
          user.id,
        ]
      );
      revalidatePublicPages();
      return NextResponse.json({ message: "Workshop scheduled!" }, { status: 201 });
    }

    if (action === "mark_workshop_attendance") {
      const { registrationId, attendanceStatus } = body;
      await query(
        `UPDATE workshop_registrations SET attendance_status = $1 WHERE id = $2`,
        [attendanceStatus, registrationId]
      );
      return NextResponse.json({ message: "Workshop attendance updated!" });
    }

    if (action === "review_intern_project") {
      const { enrollmentId, mentorFeedback, progressPercent, status } = body;
      await query(
        `UPDATE internship_enrollments
         SET mentor_feedback = $1, progress_percent = COALESCE($2, progress_percent),
             status = COALESCE($3, status),
             completed_at = CASE WHEN $3 = 'completed' THEN NOW() ELSE completed_at END
         WHERE id = $4`,
        [mentorFeedback, progressPercent ? Number(progressPercent) : null, status || null, enrollmentId]
      );
      return NextResponse.json({ message: "Internship project feedback saved!" });
    }

    return NextResponse.json({ error: "Unknown faculty action" }, { status: 400 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Faculty action error:", err);
    return NextResponse.json({ error: "Faculty action failed" }, { status: 500 });
  }
}
