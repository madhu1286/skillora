import { NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";
import { computeCourseProgressTracking } from "@/lib/courses/student-tracking";
import { ensureRegisteredMentorProfiles } from "@/lib/mentors/availability";

export async function GET() {
  try {
    const user = await requireRole(["mentor", "admin"]);
    await ensureRegisteredMentorProfiles();

    const mentor = await queryOne<{
      id: string;
      display_name: string;
      qualification: string;
      specialization: string;
      availability_status: string;
    }>(`SELECT * FROM mentors WHERE user_id = $1`, [user.id]);

    if (!mentor && user.role === "mentor") {
      return NextResponse.json({
        mentor: null,
        stats: {
          assignedStudents: 0,
          avgProgress: 0,
          completedAssignments: 0,
          pendingAssignments: 0,
          totalModulesCompletedAcrossStudents: 0,
        },
        mentorCourses: [],
        assignedStudents: [],
        assignmentStatusList: [],
        notifications: [],
      });
    }

    const mentorId = mentor?.id;
    const scopeCondition = mentorId
      ? `(e.assigned_mentor_id = $1
          OR (e.assigned_mentor_id IS NULL AND e.preferred_mentor_id = $1)
          OR (e.assigned_mentor_id IS NULL AND e.preferred_mentor_id IS NULL AND EXISTS (SELECT 1 FROM course_mentors cm WHERE cm.course_id = e.course_id AND cm.mentor_id = $1)))`
      : `TRUE`;
    const params = mentorId ? [mentorId] : [];

    const [
      assignedStudentsRes,
      assignmentStatusRes,
      notificationsRes,
      courseMentorsRes,
    ] = await Promise.all([
      query<{
        enrollment_id: string;
        student_id: string;
        course_id: string;
        student_name: string;
        student_email: string;
        student_phone: string | null;
        course_code: string;
        course_title: string;
        progress_percent: string;
        enrollment_status: string;
        enrolled_at: string | null;
        college_name: string | null;
        roll_number: string | null;
        place: string | null;
        state: string | null;
        academic_year: string | null;
        current_semester: string | null;
        skill_points: number | null;
        learning_streak: number | null;
        certificate_code: string | null;
        lessons_completed: number;
        total_lessons: number;
      }>(
        `SELECT e.id AS enrollment_id, e.user_id AS student_id, e.course_id,
                u.full_name AS student_name, u.email AS student_email, u.phone AS student_phone,
                c.course_code, c.title AS course_title, e.progress_percent::text,
                e.status AS enrollment_status, e.enrolled_at::text,
                sp.college_name, sp.roll_number, sp.place, sp.state,
                sp.academic_year, sp.current_semester, sp.skill_points, sp.learning_streak,
                (SELECT cert.certificate_code
                 FROM certificates cert
                 WHERE cert.user_id = e.user_id AND cert.course_id = e.course_id AND cert.status = 'valid'
                 ORDER BY cert.issue_date DESC, cert.created_at DESC LIMIT 1) AS certificate_code,
                (SELECT COUNT(*)::int FROM lesson_progress lp
                 WHERE lp.user_id = e.user_id AND lp.course_id = e.course_id AND lp.completed = TRUE) AS lessons_completed,
                (SELECT COUNT(*)::int FROM lessons l
                 JOIN course_modules m ON m.id = l.module_id
                 WHERE m.course_id = e.course_id) AS total_lessons
         FROM enrollments e
         JOIN users u ON u.id = e.user_id
         JOIN courses c ON c.id = e.course_id
         LEFT JOIN student_profiles sp ON sp.user_id = u.id
         WHERE e.status IN ('active', 'completed') AND c.fee_amount <= 0 AND ${scopeCondition}
         ORDER BY e.enrolled_at DESC NULLS LAST, u.full_name ASC`,
        params
      ),
      query<{
        assignment_id: string;
        assignment_title: string;
        due_date: string | null;
        max_score: number;
        course_id: string;
        course_title: string;
        student_id: string;
        student_name: string;
        student_email: string;
        submission_id: string | null;
        submission_status: string;
        submission_text: string | null;
        file_url: string | null;
        score: number | null;
        feedback: string | null;
        submitted_at: string | null;
      }>(
        `SELECT a.id AS assignment_id, a.title AS assignment_title, a.due_date::text, a.max_score,
                c.id AS course_id, c.title AS course_title,
                u.id AS student_id, u.full_name AS student_name, u.email AS student_email,
                s.id AS submission_id,
                COALESCE(s.status, 'pending') AS submission_status,
                s.submission_text, s.file_url, s.score, s.feedback, s.submitted_at::text
         FROM enrollments e
         JOIN users u ON u.id = e.user_id
         JOIN courses c ON c.id = e.course_id
         JOIN assignments a ON a.course_id = e.course_id
         LEFT JOIN assignment_submissions s ON s.assignment_id = a.id AND s.student_id = e.user_id
         WHERE e.status IN ('active', 'completed') AND c.fee_amount <= 0 AND ${scopeCondition}
         ORDER BY CASE COALESCE(s.status, 'pending')
                    WHEN 'pending' THEN 1
                    WHEN 'resubmission_required' THEN 2
                    WHEN 'submitted' THEN 3
                    WHEN 'under_review' THEN 4
                    ELSE 5
                  END, a.due_date ASC NULLS LAST`,
        params
      ),
      query(
        `SELECT id, title, message, is_read, created_at::text
         FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20`,
        [user.id]
      ),
      mentorId
        ? query<{ course_id: string; course_code: string; course_title: string }>(
            `SELECT c.id AS course_id, c.course_code, c.title AS course_title
             FROM course_mentors cm
             JOIN courses c ON c.id = cm.course_id
             WHERE cm.mentor_id = $1 AND c.fee_amount <= 0
             ORDER BY c.created_at DESC`,
            [mentorId]
          )
        : query<{ course_id: string; course_code: string; course_title: string }>(
            `SELECT id AS course_id, course_code, title AS course_title
             FROM courses WHERE fee_amount <= 0 ORDER BY created_at DESC`
          ),
    ]);

    const students = assignedStudentsRes.rows;
    const assigns = assignmentStatusRes.rows;
    const { byEnrollmentKey, moduleCountByCourse } =
      await computeCourseProgressTracking({
        enrollments: students.map((s) => ({
          studentId: s.student_id,
          courseId: s.course_id,
        })),
        extraCourseIds: courseMentorsRes.rows.map((c) => c.course_id),
      });

    const enrichedStudents = students.map((st) => {
      const tracking = byEnrollmentKey.get(`${st.student_id}:${st.course_id}`);
      return {
        ...st,
        modules_completed: tracking?.modules_completed ?? 0,
        total_modules: tracking?.total_modules ?? 0,
        lessons_completed: tracking?.lessons_completed ?? st.lessons_completed ?? 0,
        total_lessons: tracking?.total_lessons ?? st.total_lessons ?? 0,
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

    const courseMap = new Map<
      string,
      {
        courseId: string;
        courseCode: string;
        courseTitle: string;
        totalModules: number;
        enrolledCount: number;
        completedAllModulesCount: number;
        totalProgressSum: number;
      }
    >();

    for (const cm of courseMentorsRes.rows) {
      courseMap.set(cm.course_id, {
        courseId: cm.course_id,
        courseCode: cm.course_code,
        courseTitle: cm.course_title,
        totalModules: moduleCountByCourse.get(cm.course_id) ?? 0,
        enrolledCount: 0,
        completedAllModulesCount: 0,
        totalProgressSum: 0,
      });
    }

    for (const st of enrichedStudents) {
      const existing = courseMap.get(st.course_id) || {
        courseId: st.course_id,
        courseCode: st.course_code,
        courseTitle: st.course_title,
        totalModules: st.total_modules,
        enrolledCount: 0,
        completedAllModulesCount: 0,
        totalProgressSum: 0,
      };
      existing.enrolledCount += 1;
      existing.totalProgressSum += Number(st.progress_percent || 0);
      if (st.total_modules > 0 && st.modules_completed >= st.total_modules) {
        existing.completedAllModulesCount += 1;
      }
      courseMap.set(st.course_id, existing);
    }

    const mentorCourses = Array.from(courseMap.values()).map((c) => ({
      courseId: c.courseId,
      courseCode: c.courseCode,
      courseTitle: c.courseTitle,
      totalModules: c.totalModules,
      enrolledCount: c.enrolledCount,
      completedAllModulesCount: c.completedAllModulesCount,
      avgProgress:
        c.enrolledCount > 0 ? Math.round(c.totalProgressSum / c.enrolledCount) : 0,
    }));

    const avgProgress =
      enrichedStudents.length > 0
        ? Math.round(
            enrichedStudents.reduce((sum, s) => sum + Number(s.progress_percent || 0), 0) /
              enrichedStudents.length
          )
        : 0;

    return NextResponse.json({
      mentor,
      stats: {
        assignedStudents: enrichedStudents.length,
        avgProgress,
        completedAssignments: assigns.filter((a) => a.submission_status === "approved").length,
        pendingAssignments: assigns.filter((a) => a.submission_status !== "approved").length,
        totalModulesCompletedAcrossStudents: enrichedStudents.reduce(
          (sum, s) => sum + s.modules_completed,
          0
        ),
      },
      mentorCourses,
      assignedStudents: enrichedStudents,
      assignmentStatusList: assigns,
      notifications: notificationsRes.rows,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Mentor overview error:", err);
    return NextResponse.json({ error: "Failed to load mentor dashboard" }, { status: 500 });
  }
}
