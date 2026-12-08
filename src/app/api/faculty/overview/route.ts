import { NextResponse } from "next/server";
import { ensureCourseCurriculumColumns, query } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";

export async function GET() {
  try {
    const user = await requireRole(["faculty", "admin"]);
    await ensureCourseCurriculumColumns();

    // Never show free courses in Faculty Portal; scope to paid courses where faculty is primary lecturer or sub-lecturer
    const scopeCourse =
      user.role === "faculty"
        ? `WHERE c.fee_amount > 0 AND (c.instructor_id = $1 OR EXISTS (SELECT 1 FROM course_sub_lecturers csl WHERE csl.course_id = c.id AND csl.lecturer_id = $1))`
        : `WHERE c.fee_amount > 0`;
    const scopeInternship = user.role === "faculty" ? `WHERE ip.instructor_id = $1` : ``;
    const params = user.role === "faculty" ? [user.id] : [];

    const [
      coursesRes,
      modulesRes,
      lessonsRes,
      materialsRes,
      assignmentsRes,
      subLecturersRes,
      availableFacultyRes,
      liveClassesRes,
      finalTestsRes,
      internshipsRes,
      internEnrollmentsRes,
      workshopsRes,
      workshopRegsRes,
      notificationsRes,
    ] = await Promise.all([
      query(
        `SELECT c.*, u.full_name AS primary_lecturer_name, COUNT(DISTINCT e.user_id)::int AS enrolled_count
         FROM courses c
         LEFT JOIN users u ON u.id = c.instructor_id
         LEFT JOIN enrollments e ON e.course_id = c.id AND e.status IN ('active', 'completed')
         ${scopeCourse}
         GROUP BY c.id, u.full_name
         ORDER BY c.created_at DESC`,
        params
      ),
      query(
        `SELECT m.*, c.title AS course_title
         FROM course_modules m
         JOIN courses c ON c.id = m.course_id
         ${scopeCourse}
         ORDER BY c.title ASC, m.module_order ASC`,
        params
      ),
      query(
        `SELECT l.*, m.title AS module_title, c.title AS course_title
         FROM lessons l
         JOIN course_modules m ON m.id = l.module_id
         JOIN courses c ON c.id = m.course_id
         ${scopeCourse}
         ORDER BY l.created_at DESC`,
        params
      ),
      query(
        `SELECT lm.*, m.title AS module_title, c.title AS course_title
         FROM learning_materials lm
         JOIN course_modules m ON m.id = lm.module_id
         JOIN courses c ON c.id = lm.course_id
         ${scopeCourse}
         ORDER BY lm.created_at DESC`,
        params
      ),
      query(
        `SELECT a.*, c.title AS course_title, COUNT(s.id)::int AS submission_count
         FROM assignments a
         JOIN courses c ON c.id = a.course_id
         LEFT JOIN assignment_submissions s ON s.assignment_id = a.id
         ${scopeCourse}
         GROUP BY a.id, c.title
         ORDER BY a.created_at DESC`,
        params
      ),
      query(
        `SELECT csl.id, csl.course_id, csl.lecturer_id, u.full_name, u.email
         FROM course_sub_lecturers csl
         JOIN courses c ON c.id = csl.course_id
         JOIN users u ON u.id = csl.lecturer_id
         ${scopeCourse}
         ORDER BY csl.created_at ASC`,
        params
      ),
      query(
        `SELECT id, full_name, email, role
         FROM users
         WHERE role IN ('faculty', 'staff') AND status = 'active'
         ORDER BY full_name ASC`
      ),
      query(
        `SELECT lc.*, c.title AS course_title, c.course_code, m.title AS module_title
         FROM course_live_classes lc
         JOIN courses c ON c.id = lc.course_id
         LEFT JOIN course_modules m ON m.id = lc.module_id
         ${scopeCourse}
         ORDER BY lc.scheduled_at ASC`,
        params
      ),
      query(
        `SELECT e.id, e.course_id, e.title, e.description, e.pass_percentage::text,
                e.duration_minutes, e.scheduled_at::text, c.title AS course_title,
                (SELECT COUNT(*)::int FROM questions q WHERE q.exam_id = e.id) AS questions_count,
                (SELECT COUNT(*)::int FROM quiz_attempts qa WHERE qa.exam_id = e.id) AS attempts_count
         FROM main_examinations e
         JOIN courses c ON c.id = e.course_id
         ${scopeCourse} AND e.is_final_exam = TRUE
         ORDER BY e.scheduled_at ASC NULLS LAST, e.created_at DESC`,
        params
      ),
      query(
        `SELECT ip.*
         FROM internship_programs ip
         ${scopeInternship}
         ORDER BY ip.created_at DESC`,
        params
      ),
      query(
        `SELECT ie.*, ip.title AS internship_title, u.full_name AS student_name, u.email AS student_email
         FROM internship_enrollments ie
         JOIN internship_programs ip ON ip.id = ie.internship_id
         JOIN users u ON u.id = ie.student_id
         ${scopeInternship}
         ORDER BY ie.created_at DESC`,
        params
      ),
      query(`SELECT * FROM workshops ORDER BY workshop_date ASC`),
      query(
        `SELECT wr.id, wr.workshop_id, wr.attendance_status, w.title AS workshop_title,
                COALESCE(wr.participant_name, u.full_name) AS student_name,
                COALESCE(wr.participant_email, u.email) AS student_email
         FROM workshop_registrations wr
         JOIN workshops w ON w.id = wr.workshop_id
         LEFT JOIN users u ON u.id = wr.user_id
         ORDER BY wr.registered_at DESC`
      ),
      query(
        `SELECT id, title, message, is_read, created_at::text
         FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20`,
        [user.id]
      ),
    ]);

    return NextResponse.json({
      stats: {
        assignedCourses: coursesRes.rows.length,
        assignedInternships: internshipsRes.rows.length,
        upcomingWorkshops: workshopsRes.rows.length,
        activeModules: modulesRes.rows.length,
        internSubmissions: internEnrollmentsRes.rows.length,
        scheduledClasses: liveClassesRes.rows.length,
        recordedVideos:
          liveClassesRes.rows.filter((c) => Boolean((c as { recorded_video_url?: string | null }).recorded_video_url)).length +
          lessonsRes.rows.filter((l) => Boolean((l as { video_url?: string | null }).video_url)).length,
        sharedNotes: materialsRes.rows.length,
      },
      courses: coursesRes.rows,
      modules: modulesRes.rows,
      lessons: lessonsRes.rows,
      materials: materialsRes.rows,
      assignments: assignmentsRes.rows,
      subLecturers: subLecturersRes.rows,
      availableFaculty: availableFacultyRes.rows,
      liveClasses: liveClassesRes.rows,
      finalTests: finalTestsRes.rows,
      internships: internshipsRes.rows,
      internEnrollments: internEnrollmentsRes.rows,
      workshops: workshopsRes.rows,
      workshopRegistrations: workshopRegsRes.rows,
      notifications: notificationsRes.rows,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Faculty overview error:", err);
    return NextResponse.json({ error: "Failed to load faculty teaching portal" }, { status: 500 });
  }
}
