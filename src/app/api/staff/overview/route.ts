import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";

export async function GET() {
  try {
    const user = await requireRole(["staff", "admin"]);
    const whereClause = user.role === "staff" ? `WHERE c.instructor_id = $1` : ``;
    const params = user.role === "staff" ? [user.id] : [];

    const [coursesRes, modulesRes, lessonsRes, materialsRes, assignmentsRes, studentsRes, workshopsRes, announcementsRes] =
      await Promise.all([
        query(
          `SELECT c.*, COUNT(DISTINCT e.user_id)::int AS enrolled_count
           FROM courses c
           LEFT JOIN enrollments e ON e.course_id = c.id AND e.status IN ('active', 'completed')
           ${whereClause}
           GROUP BY c.id
           ORDER BY c.created_at DESC`,
          params
        ),
        query(
          `SELECT m.*, c.title AS course_title
           FROM course_modules m
           JOIN courses c ON c.id = m.course_id
           ${whereClause}
           ORDER BY c.title ASC, m.module_order ASC`,
          params
        ),
        query(
          `SELECT l.*, m.title AS module_title, c.title AS course_title
           FROM lessons l
           JOIN course_modules m ON m.id = l.module_id
           JOIN courses c ON c.id = m.course_id
           ${whereClause}
           ORDER BY l.created_at DESC`,
          params
        ),
        query(
          `SELECT lm.*, m.title AS module_title, c.title AS course_title
           FROM learning_materials lm
           JOIN course_modules m ON m.id = lm.module_id
           JOIN courses c ON c.id = lm.course_id
           ${whereClause}
           ORDER BY lm.created_at DESC`,
          params
        ),
        query(
          `SELECT a.*, c.title AS course_title,
                  COUNT(s.id)::int AS submission_count
           FROM assignments a
           JOIN courses c ON c.id = a.course_id
           LEFT JOIN assignment_submissions s ON s.assignment_id = a.id
           ${whereClause}
           GROUP BY a.id, c.title
           ORDER BY a.created_at DESC`,
          params
        ),
        query(
          `SELECT u.id, u.full_name, u.email, c.title AS course_title, e.progress_percent, e.status
           FROM enrollments e
           JOIN users u ON u.id = e.user_id
           JOIN courses c ON c.id = e.course_id
           ${whereClause}
           ORDER BY e.enrolled_at DESC NULLS LAST`,
          params
        ),
        query(`SELECT * FROM workshops ORDER BY workshop_date ASC`),
        query(`SELECT * FROM announcements ORDER BY created_at DESC LIMIT 20`),
      ]);

    const courses = coursesRes.rows as Array<{ enrolled_count: number }>;

    return NextResponse.json({
      stats: {
        assignedCourses: courses.length,
        enrolledStudents: courses.reduce((sum, c) => sum + Number(c.enrolled_count || 0), 0),
        activeModules: modulesRes.rows.length,
        totalMaterials: materialsRes.rows.length,
        totalAssignments: assignmentsRes.rows.length,
      },
      courses: coursesRes.rows,
      modules: modulesRes.rows,
      lessons: lessonsRes.rows,
      materials: materialsRes.rows,
      assignments: assignmentsRes.rows,
      students: studentsRes.rows,
      workshops: workshopsRes.rows,
      announcements: announcementsRes.rows,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Staff overview error:", err);
    return NextResponse.json({ error: "Failed to load staff overview" }, { status: 500 });
  }
}
