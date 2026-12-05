import { NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";

export async function GET() {
  try {
    const user = await requireRole(["mentor", "admin"]);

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
        },
        assignedStudents: [],
        assignmentStatusList: [],
        notifications: [],
      });
    }

    const mentorId = mentor?.id;
    const scopeCondition = mentorId ? `e.assigned_mentor_id = $1` : `TRUE`;
    const params = mentorId ? [mentorId] : [];

    // Mentors ONLY see their assigned students, their progress, and their assignment completions
    const [assignedStudentsRes, assignmentStatusRes, notificationsRes] = await Promise.all([
      query<{
        enrollment_id: string;
        student_id: string;
        course_id: string;
        student_name: string;
        student_email: string;
        student_phone: string | null;
        course_title: string;
        progress_percent: string;
        enrollment_status: string;
        lessons_completed: number;
        total_lessons: number;
      }>(
        `SELECT e.id AS enrollment_id, e.user_id AS student_id, e.course_id,
                u.full_name AS student_name, u.email AS student_email, u.phone AS student_phone,
                c.title AS course_title, e.progress_percent::text, e.status AS enrollment_status,
                (SELECT COUNT(*)::int FROM lesson_progress lp
                 WHERE lp.user_id = e.user_id AND lp.course_id = e.course_id AND lp.completed = TRUE) AS lessons_completed,
                (SELECT COUNT(*)::int FROM lessons l
                 JOIN course_modules m ON m.id = l.module_id
                 WHERE m.course_id = e.course_id) AS total_lessons
         FROM enrollments e
         JOIN users u ON u.id = e.user_id
         JOIN courses c ON c.id = e.course_id
         WHERE ${scopeCondition}
         ORDER BY e.progress_percent ASC, u.full_name ASC`,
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
         WHERE ${scopeCondition}
         ORDER BY CASE COALESCE(s.status, 'pending')
                    WHEN 'pending' THEN 1
                    WHEN 'resubmission_required' THEN 2
                    WHEN 'submitted' THEN 3
                    WHEN 'under_review' THEN 4
                    ELSE 5
                  END, a.due_date ASC NULLS LAST`,
        params
      ),
      query(`SELECT id, title, message, is_read, created_at::text FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20`, [
        user.id,
      ]),
    ]);

    const students = assignedStudentsRes.rows;
    const assigns = assignmentStatusRes.rows;
    const avgProgress =
      students.length > 0
        ? Math.round(
            students.reduce((sum, s) => sum + Number(s.progress_percent || 0), 0) /
              students.length
          )
        : 0;

    return NextResponse.json({
      mentor,
      stats: {
        assignedStudents: students.length,
        avgProgress,
        completedAssignments: assigns.filter((a) => a.submission_status === "approved").length,
        pendingAssignments: assigns.filter((a) => a.submission_status !== "approved").length,
      },
      assignedStudents: students,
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
