import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";
import { slugify } from "@/lib/utils";
import { createNotification } from "@/lib/notifications";

async function assertStaffCourseAccess(userId: string, role: string, courseId: string) {
  if (role === "admin") return;
  const course = await queryOne<{ instructor_id: string | null }>(
    `SELECT instructor_id FROM courses WHERE id = $1`,
    [courseId]
  );
  if (!course || course.instructor_id !== userId) {
    throw new AuthError("Forbidden: you can only manage courses assigned to you", 403);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(["staff", "admin"]);
    const body = await req.json();
    const { action } = body;

    if (action === "propose_course") {
      // Staff can submit a course proposal, which remains 'pending_approval' and unpublished until Admin approves!
      const { courseCode, title, description, duration, feeAmount } = body;
      const slug = `${slugify(title)}-${Date.now().toString(36).slice(-4)}`;
      await query(
        `INSERT INTO courses (
           course_code, title, slug, description, duration, fee_amount,
           instructor_id, status, is_published, created_by
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending_approval', FALSE, $7)`,
        [
          courseCode.toUpperCase(),
          title,
          slug,
          description,
          duration,
          Number(feeAmount || 0),
          user.id,
        ]
      );
      return NextResponse.json({
        message: "Course proposal submitted for Admin approval (unpublished until approved).",
      });
    }

    if (action === "create_module") {
      const { courseId, title, description, introduction, estimatedMinutes } = body;
      await assertStaffCourseAccess(user.id, user.role, courseId);
      const maxOrd = await queryOne<{ m: number }>(
        `SELECT COALESCE(MAX(module_order), 0)::int AS m FROM course_modules WHERE course_id = $1`,
        [courseId]
      );
      const mod = await queryOne<{ id: string }>(
        `INSERT INTO course_modules (course_id, module_order, title, description, introduction, estimated_minutes)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
        [
          courseId,
          (maxOrd?.m ?? 0) + 1,
          title,
          description || "",
          introduction || description || "",
          Number(estimatedMinutes || 60),
        ]
      );
      return NextResponse.json({ id: mod!.id, message: "Module created!" }, { status: 201 });
    }

    if (action === "create_lesson") {
      const { moduleId, title, lessonType, videoUrl, textContent, meetingLink, scheduledAt } = body;
      const mod = await queryOne<{ course_id: string }>(
        `SELECT course_id FROM course_modules WHERE id = $1`,
        [moduleId]
      );
      if (!mod) return NextResponse.json({ error: "Module not found" }, { status: 404 });
      await assertStaffCourseAccess(user.id, user.role, mod.course_id);

      const maxOrd = await queryOne<{ m: number }>(
        `SELECT COALESCE(MAX(lesson_order), 0)::int AS m FROM lessons WHERE module_id = $1`,
        [moduleId]
      );
      await query(
        `INSERT INTO lessons (module_id, lesson_order, title, lesson_type, video_url, text_content, meeting_link, scheduled_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          moduleId,
          (maxOrd?.m ?? 0) + 1,
          title,
          lessonType || "video",
          videoUrl || null,
          textContent || null,
          meetingLink || null,
          scheduledAt || null,
        ]
      );
      return NextResponse.json({ message: "Lesson / lecture added!" }, { status: 201 });
    }

    if (action === "add_material") {
      const { moduleId, courseId, title, materialType, fileUrl } = body;
      await assertStaffCourseAccess(user.id, user.role, courseId);
      await query(
        `INSERT INTO learning_materials (module_id, course_id, title, material_type, file_url, uploaded_by)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          moduleId,
          courseId,
          title,
          materialType || "pdf",
          fileUrl || `/api/materials/sample-guide?topic=${encodeURIComponent(title)}`,
          user.id,
        ]
      );
      return NextResponse.json({ message: "Learning material uploaded!" }, { status: 201 });
    }

    if (action === "create_assignment") {
      const { courseId, moduleId, title, description, dueDate, maxScore } = body;
      await assertStaffCourseAccess(user.id, user.role, courseId);
      await query(
        `INSERT INTO assignments (course_id, module_id, title, description, due_date, max_score, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          courseId,
          moduleId || null,
          title,
          description,
          dueDate || null,
          Number(maxScore || 100),
          user.id,
        ]
      );
      const enrolled = await query<{ user_id: string }>(
        `SELECT user_id FROM enrollments WHERE course_id = $1 AND status = 'active'`,
        [courseId]
      );
      for (const st of enrolled.rows) {
        await createNotification({
          userId: st.user_id,
          title: "New Assignment Posted",
          message: `New assignment: ${title}`,
          type: "info",
          linkUrl: "/student",
        });
      }
      return NextResponse.json({ message: "Assignment created and students notified!" }, { status: 201 });
    }

    if (action === "create_exam_question") {
      const { moduleId, courseId, questionText, options, correctOptionIndex, explanation, difficulty } = body;
      await assertStaffCourseAccess(user.id, user.role, courseId);
      let exam = await queryOne<{ id: string }>(
        `SELECT id FROM main_examinations WHERE module_id = $1 LIMIT 1`,
        [moduleId]
      );
      if (!exam) {
        exam = await queryOne<{ id: string }>(
          `INSERT INTO main_examinations (module_id, course_id, title, pass_percentage)
           VALUES ($1, $2, 'Module Evaluation Exam', 75.00) RETURNING id`,
          [moduleId, courseId]
        );
      }
      await query(
        `INSERT INTO questions (exam_id, difficulty, question_text, options, correct_option_index, explanation)
         VALUES ($1, $2, $3, $4::jsonb, $5, $6)`,
        [
          exam!.id,
          difficulty || "medium",
          questionText,
          JSON.stringify(options),
          Number(correctOptionIndex || 0),
          explanation || "Verified by course instructor.",
        ]
      );
      return NextResponse.json({ message: "Exam question added!" }, { status: 201 });
    }

    if (action === "add_announcement") {
      const { courseId, title, content } = body;
      if (courseId) await assertStaffCourseAccess(user.id, user.role, courseId);
      await query(
        `INSERT INTO announcements (course_id, title, content, audience, created_by)
         VALUES ($1, $2, $3, 'students', $4)`,
        [courseId || null, title, content, user.id]
      );
      return NextResponse.json({ message: "Announcement published!" }, { status: 201 });
    }

    return NextResponse.json({ error: "Unknown staff action" }, { status: 400 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Staff action error:", err);
    return NextResponse.json({ error: "Staff action failed" }, { status: 500 });
  }
}
