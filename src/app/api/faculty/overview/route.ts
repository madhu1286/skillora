import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";
import { computeCourseProgressTracking } from "@/lib/courses/student-tracking";

export async function GET() {
  try {
    const user = await requireRole(["faculty", "admin"]);
    const scopeCourse = user.role === "faculty" ? `WHERE c.instructor_id = $1` : ``;
    const scopeInternship = user.role === "faculty" ? `WHERE ip.instructor_id = $1` : ``;
    const params = user.role === "faculty" ? [user.id] : [];

    const [
      coursesRes,
      modulesRes,
      lessonsRes,
      materialsRes,
      assignmentsRes,
      internshipsRes,
      internEnrollmentsRes,
      workshopsRes,
      workshopRegsRes,
      studentsRes,
      notificationsRes,
    ] = await Promise.all([
      query(
        `SELECT c.*, COUNT(DISTINCT e.user_id)::int AS enrolled_count
         FROM courses c
         LEFT JOIN enrollments e ON e.course_id = c.id AND e.status IN ('active', 'completed')
         ${scopeCourse}
         GROUP BY c.id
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
      query<{
        enrollment_id: string;
        id: string;
        course_id: string;
        full_name: string;
        email: string;
        phone: string | null;
        course_title: string;
        course_code: string;
        progress_percent: string;
        status: string;
        enrolled_at: string | null;
        college_name: string | null;
        roll_number: string | null;
        place: string | null;
        state: string | null;
        academic_year: string | null;
        current_semester: string | null;
        skill_points: number | null;
        learning_streak: number | null;
        assigned_mentor_name: string | null;
        certificate_code: string | null;
      }>(
        `SELECT e.id AS enrollment_id, u.id, e.course_id, u.full_name, u.email, u.phone,
                c.title AS course_title, c.course_code,
                e.progress_percent::text, e.status, e.enrolled_at::text,
                sp.college_name, sp.roll_number, sp.place, sp.state,
                sp.academic_year, sp.current_semester, sp.skill_points, sp.learning_streak,
                am.display_name AS assigned_mentor_name,
                (SELECT cert.certificate_code
                 FROM certificates cert
                 WHERE cert.user_id = u.id AND cert.course_id = e.course_id AND cert.status = 'valid'
                 ORDER BY cert.issue_date DESC, cert.created_at DESC LIMIT 1) AS certificate_code
         FROM enrollments e
         JOIN users u ON u.id = e.user_id
         JOIN courses c ON c.id = e.course_id
         LEFT JOIN student_profiles sp ON sp.user_id = u.id
         LEFT JOIN mentors am ON am.id = e.assigned_mentor_id
         ${scopeCourse}
         ORDER BY e.enrolled_at DESC NULLS LAST, u.full_name ASC`,
        params
      ),
      query(
        `SELECT id, title, message, is_read, created_at::text
         FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20`,
        [user.id]
      ),
    ]);

    const { byEnrollmentKey } = await computeCourseProgressTracking({
      enrollments: studentsRes.rows.map((s) => ({
        studentId: s.id,
        courseId: s.course_id,
      })),
    });

    const enrichedStudents = studentsRes.rows.map((st) => {
      const tracking = byEnrollmentKey.get(`${st.id}:${st.course_id}`);
      return {
        ...st,
        modules_completed: tracking?.modules_completed ?? 0,
        total_modules: tracking?.total_modules ?? 0,
        lessons_completed: tracking?.lessons_completed ?? 0,
        total_lessons: tracking?.total_lessons ?? 0,
        quizzes_passed: tracking?.quizzes_passed ?? 0,
        total_quizzes: tracking?.total_quizzes ?? 0,
        assignments_submitted: tracking?.assignments_submitted ?? 0,
        assignments_approved: tracking?.assignments_approved ?? 0,
        total_assignments: tracking?.total_assignments ?? 0,
        final_exam_passed: tracking?.final_exam_passed ?? false,
        final_exam_score: tracking?.final_exam_score ?? null,
        module_breakdown: tracking?.module_breakdown ?? [],
      };
    });

    return NextResponse.json({
      stats: {
        assignedCourses: coursesRes.rows.length,
        assignedInternships: internshipsRes.rows.length,
        upcomingWorkshops: workshopsRes.rows.length,
        activeModules: modulesRes.rows.length,
        enrolledStudents: enrichedStudents.length,
      },
      courses: coursesRes.rows,
      modules: modulesRes.rows,
      lessons: lessonsRes.rows,
      materials: materialsRes.rows,
      assignments: assignmentsRes.rows,
      internships: internshipsRes.rows,
      internEnrollments: internEnrollmentsRes.rows,
      workshops: workshopsRes.rows,
      workshopRegistrations: workshopRegsRes.rows,
      students: enrichedStudents,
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
