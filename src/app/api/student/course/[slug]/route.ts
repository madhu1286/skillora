import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";
import { checkCourseCertificateEligibility } from "@/lib/certificates/generator";
import { getSelectableMentorsForCourse } from "@/lib/mentors/availability";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const user = await requireRole(["student", "admin"]);
    const { slug } = await context.params;

    const course = await queryOne<{
      id: string;
      title: string;
      slug: string;
      description: string;
      duration: string;
      fee_amount: string;
      instructor_name: string | null;
      whatsapp_group_link: string | null;
      camera_verification_required: boolean;
      requires_admin_cert_approval: boolean;
    }>(
      `SELECT c.id, c.title, c.slug, c.description, c.duration, c.fee_amount::text,
              u.full_name AS instructor_name, c.whatsapp_group_link,
              c.camera_verification_required, c.requires_admin_cert_approval
       FROM courses c
       LEFT JOIN users u ON u.id = c.instructor_id
       WHERE c.slug = $1`,
      [slug]
    );
    if (!course) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }

    // Enforce verified enrollment access (Admin can inspect any)
    const enrollment = await queryOne<{
      id: string;
      status: string;
      progress_percent: string;
      mentor_id: string | null;
      mentor_name: string | null;
      enrolled_at: string | null;
    }>(
      `SELECT e.id, e.status, e.progress_percent::text,
              COALESCE(
                e.assigned_mentor_id,
                e.preferred_mentor_id,
                (SELECT cm.mentor_id FROM course_mentors cm WHERE cm.course_id = e.course_id ORDER BY cm.created_at DESC LIMIT 1)
              ) AS mentor_id,
              COALESCE(
                m.display_name,
                (SELECT m2.display_name FROM course_mentors cm JOIN mentors m2 ON m2.id = cm.mentor_id WHERE cm.course_id = e.course_id ORDER BY cm.created_at DESC LIMIT 1)
              ) AS mentor_name,
              COALESCE(e.enrolled_at, e.created_at)::text AS enrolled_at
       FROM enrollments e
       LEFT JOIN mentors m ON m.id = COALESCE(e.assigned_mentor_id, e.preferred_mentor_id)
       WHERE e.user_id = $1 AND e.course_id = $2`,
      [user.id, course.id]
    );

    if (
      user.role !== "admin" &&
      (!enrollment || !["active", "completed"].includes(enrollment.status))
    ) {
      return NextResponse.json(
        { error: "Access denied. Confirmed enrollment is required for this course." },
        { status: 403 }
      );
    }

    const [
      modulesRes,
      lessonsRes,
      progressRes,
      materialsRes,
      practiceRes,
      examsRes,
      attemptsRes,
      assignmentsRes,
      submissionsRes,
      forumRes,
      repliesRes,
      certRow,
      eligibility,
      subLecturersRes,
      liveClassesRes,
    ] = await Promise.all([
      query(`SELECT * FROM course_modules WHERE course_id = $1 ORDER BY module_order ASC`, [
        course.id,
      ]),
      query(
        `SELECT l.* FROM lessons l
         JOIN course_modules m ON m.id = l.module_id
         WHERE m.course_id = $1
         ORDER BY m.module_order ASC, l.lesson_order ASC`,
        [course.id]
      ),
      query(`SELECT lesson_id, completed FROM lesson_progress WHERE user_id = $1 AND course_id = $2`, [
        user.id,
        course.id,
      ]),
      query(`SELECT * FROM learning_materials WHERE course_id = $1 ORDER BY created_at ASC`, [
        course.id,
      ]),
      query(
        `SELECT pq.id AS quiz_id, pq.module_id, pq.title,
                q.id AS question_id, q.difficulty, q.question_text, q.options
         FROM practice_quizzes pq
         JOIN course_modules m ON m.id = pq.module_id
         JOIN questions q ON q.practice_quiz_id = pq.id
         WHERE m.course_id = $1
         ORDER BY CASE q.difficulty WHEN 'easy' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END`,
        [course.id]
      ),
      query(
        `SELECT ex.*,
                json_agg(
                  json_build_object(
                    'id', q.id,
                    'difficulty', q.difficulty,
                    'question_type', COALESCE(q.question_type, 'quiz'),
                    'question_text', q.question_text,
                    'options', q.options,
                    'programming_language', q.programming_language,
                    'starter_code', q.starter_code
                  )
                ) AS questions
         FROM main_examinations ex
         LEFT JOIN questions q ON q.exam_id = ex.id
         WHERE ex.course_id = $1
         GROUP BY ex.id
         ORDER BY ex.is_final_exam ASC, ex.created_at ASC`,
        [course.id]
      ),
      query(
        `SELECT * FROM quiz_attempts WHERE user_id = $1 AND course_id = $2 ORDER BY submitted_at DESC`,
        [user.id, course.id]
      ),
      query(`SELECT * FROM assignments WHERE course_id = $1 ORDER BY created_at ASC`, [course.id]),
      query(
        `SELECT * FROM assignment_submissions WHERE student_id = $1 AND course_id = $2`,
        [user.id, course.id]
      ),
      query(
        `SELECT ft.*, u.full_name AS author_name, u.role AS author_role
         FROM forum_threads ft
         JOIN users u ON u.id = ft.author_id
         WHERE ft.course_id = $1
         ORDER BY ft.is_pinned DESC, ft.created_at DESC`,
        [course.id]
      ),
      query(
        `SELECT fr.*, u.full_name AS author_name, u.role AS author_role
         FROM forum_replies fr
         JOIN forum_threads ft ON ft.id = fr.thread_id
         JOIN users u ON u.id = fr.author_id
         WHERE ft.course_id = $1
         ORDER BY fr.created_at ASC`,
        [course.id]
      ),
      queryOne(
        `SELECT * FROM certificates WHERE user_id = $1 AND course_id = $2 AND status <> 'revoked' LIMIT 1`,
        [user.id, course.id]
      ),
      checkCourseCertificateEligibility(user.id, course.id),
      query(
        `SELECT u.id, u.full_name, u.email
         FROM course_sub_lecturers csl
         JOIN users u ON u.id = csl.lecturer_id
         WHERE csl.course_id = $1
         ORDER BY csl.created_at ASC`,
        [course.id]
      ),
      query(
        `SELECT id, module_id, lecturer_name, title, description,
                scheduled_at::text, duration_minutes, meeting_link,
                recorded_video_url, notes_url, notes_title, status
         FROM course_live_classes
         WHERE course_id = $1
         ORDER BY scheduled_at ASC`,
        [course.id]
      ),
    ]);

    const isFreeCourse = parseFloat(course.fee_amount || "0") <= 0;
    const availableMentors =
      isFreeCourse && enrollment && !enrollment.mentor_id
        ? (await getSelectableMentorsForCourse(course.id)).mentors
        : [];

    return NextResponse.json({
      course,
      enrollment,
      availableMentors,
      modules: modulesRes.rows,
      lessons: lessonsRes.rows,
      lessonProgress: progressRes.rows,
      materials: materialsRes.rows,
      practiceQuestions: practiceRes.rows,
      examinations: examsRes.rows,
      attempts: attemptsRes.rows,
      assignments: assignmentsRes.rows,
      submissions: submissionsRes.rows,
      forumThreads: forumRes.rows,
      forumReplies: repliesRes.rows,
      certificate: certRow,
      eligibility,
      subLecturers: subLecturersRes.rows,
      liveClasses: liveClassesRes.rows,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Student course LMS error:", err);
    return NextResponse.json({ error: "Failed to load course LMS" }, { status: 500 });
  }
}
