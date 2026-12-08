import { NextResponse } from "next/server";
import { ensureCourseCurriculumColumns, ensureFacultyVerificationColumns, query, queryOne } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";
import { ensureFacultyMentorProfiles, getMentorCourseLocks } from "@/lib/mentors/availability";

export async function GET() {
  try {
    await requireRole(["admin"]);
    await ensureFacultyVerificationColumns();
    await ensureCourseCurriculumColumns();
    await ensureFacultyMentorProfiles();

    const [
      counts,
      usersRes,
      coursesRes,
      mentorsRes,
      enrollmentsRes,
      paymentsRes,
      certificatesRes,
      internshipsRes,
      internshipAppsRes,
      workshopsRes,
      workshopRegsRes,
      collegeWorkshopsRes,
      collegeWorkshopRegsRes,
      cmsRes,
      auditRes,
      cameraRes,
      collegesRes,
      ticketsRes,
      emailLogsRes,
      contactRes,
      recsRes,
      prereqRes,
      categoriesRes,
      monthlyRes,
    ] = await Promise.all([
      queryOne<{
        total_students: string;
        active_students: string;
        total_faculty: string;
        total_staff: string;
        total_mentors: string;
        total_courses: string;
        active_internships: string;
        upcoming_workshops: string;
        total_enrollments: string;
        completed_enrollments: string;
        total_revenue: string;
        pending_approvals: string;
        certificates_issued: string;
      }>(`
        SELECT
          (SELECT COUNT(*) FROM users WHERE role = 'student')::text AS total_students,
          (SELECT COUNT(*) FROM users WHERE role = 'student' AND status = 'active')::text AS active_students,
          (SELECT COUNT(*) FROM users WHERE role = 'faculty')::text AS total_faculty,
          (SELECT COUNT(*) FROM users WHERE role = 'staff')::text AS total_staff,
          (SELECT COUNT(*) FROM mentors)::text AS total_mentors,
          (SELECT COUNT(*) FROM courses)::text AS total_courses,
          (SELECT COUNT(*) FROM internship_programs WHERE status IN ('approved','active'))::text AS active_internships,
          (SELECT COUNT(*) FROM workshops WHERE status IN ('upcoming','live'))::text AS upcoming_workshops,
          (SELECT COUNT(*) FROM enrollments WHERE status IN ('active','completed'))::text AS total_enrollments,
          (SELECT COUNT(*) FROM enrollments WHERE status = 'completed')::text AS completed_enrollments,
          COALESCE((SELECT SUM(amount) FROM payments WHERE status = 'paid'), 0)::text AS total_revenue,
          (
            (SELECT COUNT(*) FROM users WHERE status = 'pending_verification') +
            (SELECT COUNT(*) FROM courses WHERE status = 'pending_approval') +
            (SELECT COUNT(*) FROM certificates WHERE status = 'pending_approval') +
            (SELECT COUNT(*) FROM internship_applications WHERE status = 'applied')
          )::text AS pending_approvals,
          (SELECT COUNT(*) FROM certificates WHERE status = 'valid')::text AS certificates_issued
      `),
      query(
        `SELECT u.id, u.email, u.full_name, u.role, u.status, u.email_verified, u.phone, u.created_at::text,
                sp.college_name, sp.skill_points,
                fp.institution_name, fp.id_card_url, fp.qualification AS faculty_qualification,
                fp.specialization AS faculty_specialization, fp.experience_years AS faculty_experience_years
         FROM users u
         LEFT JOIN student_profiles sp ON sp.user_id = u.id
         LEFT JOIN faculty_profiles fp ON fp.user_id = u.id
         ORDER BY u.created_at DESC`
      ),
      query(
        `SELECT c.*, cat.name AS category_name, u.full_name AS instructor_name,
                (SELECT cm.mentor_id FROM course_mentors cm WHERE cm.course_id = c.id ORDER BY cm.created_at DESC LIMIT 1) AS mentor_id,
                (SELECT m.display_name FROM course_mentors cm JOIN mentors m ON m.id = cm.mentor_id WHERE cm.course_id = c.id ORDER BY cm.created_at DESC LIMIT 1) AS mentor_name,
                COALESCE(
                  (SELECT json_agg(json_build_object('id', su.id, 'full_name', su.full_name))
                   FROM course_sub_lecturers csl JOIN users su ON su.id = csl.lecturer_id
                   WHERE csl.course_id = c.id),
                  '[]'::json
                ) AS sub_lecturers
         FROM courses c
         LEFT JOIN course_categories cat ON cat.id = c.category_id
         LEFT JOIN users u ON u.id = c.instructor_id
         ORDER BY c.created_at DESC`
      ),
      query(
        `SELECT m.*, u.email, u.status AS user_status
         FROM mentors m
         JOIN users u ON u.id = m.user_id
         WHERE u.role = 'mentor'
         ORDER BY m.created_at ASC`
      ),
      query(
        `SELECT e.id, e.user_id, e.course_id, e.status, e.progress_percent, e.preferred_mentor_id, e.assigned_mentor_id,
                u.full_name AS student_name, u.email AS student_email, c.title AS course_title,
                pm.display_name AS preferred_mentor_name, am.display_name AS assigned_mentor_name
         FROM enrollments e
         JOIN users u ON u.id = e.user_id
         JOIN courses c ON c.id = e.course_id
         LEFT JOIN mentors pm ON pm.id = e.preferred_mentor_id
         LEFT JOIN mentors am ON am.id = e.assigned_mentor_id
         ORDER BY e.created_at DESC`
      ),
      query(
        `SELECT p.*, u.full_name AS student_name, u.email AS student_email, c.title AS course_title
         FROM payments p
         JOIN users u ON u.id = p.user_id
         LEFT JOIN courses c ON c.id = p.course_id
         ORDER BY p.created_at DESC`
      ),
      query(
        `SELECT cert.*, COALESCE(cert.recipient_email, u.email) AS student_email
         FROM certificates cert
         LEFT JOIN users u ON u.id = cert.user_id
         ORDER BY cert.created_at DESC`
      ),
      query(`SELECT * FROM internship_programs ORDER BY created_at DESC`),
      query(
        `SELECT ia.*, ip.title AS internship_title, u.full_name AS student_name, u.email AS student_email
         FROM internship_applications ia
         JOIN internship_programs ip ON ip.id = ia.internship_id
         JOIN users u ON u.id = ia.student_id
         ORDER BY ia.applied_at DESC`
      ),
      query(`SELECT * FROM workshops ORDER BY workshop_date ASC`),
      query(
        `SELECT wr.id, wr.workshop_id, wr.user_id,
                COALESCE(wr.participant_name, u.full_name) AS participant_name,
                COALESCE(wr.participant_email, u.email) AS participant_email,
                wr.participant_phone, wr.college_name,
                wr.attendance_status, wr.certificate_issued, wr.certificate_type,
                wr.certificate_code, wr.registered_at::text,
                w.title AS workshop_title, w.status AS workshop_status
         FROM workshop_registrations wr
         JOIN workshops w ON w.id = wr.workshop_id
         LEFT JOIN users u ON u.id = wr.user_id
         ORDER BY wr.registered_at DESC`
      ),
      query(`SELECT * FROM college_workshops ORDER BY workshop_date ASC, created_at DESC`),
      query(
        `SELECT r.id, r.workshop_id, r.student_name, r.student_email,
                r.college_name, r.branch, r.otp_verified,
                r.certificate_issued, r.certificate_type, r.certificate_code,
                r.registered_at::text,
                w.title AS workshop_title, w.status AS workshop_status,
                w.workshop_date::text AS workshop_date
         FROM college_workshop_registrations r
         JOIN college_workshops w ON w.id = r.workshop_id
         ORDER BY r.registered_at DESC`
      ),
      query(`SELECT section_key, content FROM homepage_content`),
      query(
        `SELECT al.*, u.full_name AS actor_name
         FROM audit_logs al
         LEFT JOIN users u ON u.id = al.actor_id
         ORDER BY al.created_at DESC LIMIT 80`
      ),
      query(
        `SELECT cv.*, u.full_name AS student_name, c.title AS course_title, e.title AS exam_title
         FROM camera_verifications cv
         JOIN users u ON u.id = cv.user_id
         JOIN courses c ON c.id = cv.course_id
         JOIN main_examinations e ON e.id = cv.exam_id
         ORDER BY cv.created_at DESC`
      ),
      query(
        `SELECT cp.*, c.title AS course_title
         FROM college_partnerships cp
         LEFT JOIN courses c ON c.id = cp.assigned_course_id
         ORDER BY cp.created_at DESC`
      ),
      query(
        `SELECT st.*, u.full_name AS user_name, u.email AS user_email
         FROM support_tickets st
         JOIN users u ON u.id = st.user_id
         ORDER BY st.created_at DESC`
      ),
      query(`SELECT * FROM email_logs ORDER BY created_at DESC LIMIT 50`),
      query(`SELECT * FROM contact_messages ORDER BY created_at DESC LIMIT 30`),
      query(
        `SELECT cr.*, c1.title AS course_title, c2.title AS recommended_title
         FROM course_recommendations cr
         JOIN courses c1 ON c1.id = cr.course_id
         JOIN courses c2 ON c2.id = cr.recommended_course_id`
      ),
      query(
        `SELECT cp.*, c1.title AS course_title, c2.title AS prerequisite_title
         FROM course_prerequisites cp
         JOIN courses c1 ON c1.id = cp.course_id
         JOIN courses c2 ON c2.id = cp.prerequisite_course_id`
      ),
      query(`SELECT * FROM course_categories ORDER BY name ASC`),
      query<{ month: string; revenue: string; enrollments: string }>(`
        WITH months AS (
          SELECT generate_series(
            date_trunc('month', NOW()) - INTERVAL '5 months',
            date_trunc('month', NOW()),
            INTERVAL '1 month'
          ) AS m
        )
        SELECT
          to_char(months.m, 'Mon') AS month,
          COALESCE((
            SELECT SUM(p.amount)
            FROM payments p
            WHERE p.status = 'paid'
              AND date_trunc('month', p.created_at) = months.m
          ), 0)::text AS revenue,
          COALESCE((
            SELECT COUNT(*)
            FROM enrollments e
            WHERE e.status IN ('active', 'completed')
              AND date_trunc('month', COALESCE(e.enrolled_at, e.created_at)) = months.m
          ), 0)::text AS enrollments
        FROM months
        ORDER BY months.m ASC
      `),
    ]);

    const mentorLocks = await getMentorCourseLocks();
    const enrichedMentors = mentorsRes.rows.map((m) => {
      const mid = String((m as { id: string }).id);
      const lock = mentorLocks.get(mid);
      return {
        ...m,
        locked_course_id: lock?.courseId ?? null,
        locked_course_title: lock?.courseTitle ?? null,
      };
    });

    const cms: Record<string, unknown> = {};
    for (const r of cmsRes.rows as Array<{ section_key: string; content: unknown }>) {
      cms[r.section_key] = r.content;
    }

    const totalEnr = parseInt(counts?.total_enrollments || "0", 10);
    const compEnr = parseInt(counts?.completed_enrollments || "0", 10);

    return NextResponse.json({
      stats: {
        totalStudents: parseInt(counts?.total_students || "0", 10),
        activeStudents: parseInt(counts?.active_students || "0", 10),
        totalFaculty: parseInt(counts?.total_faculty || "0", 10),
        totalStaff: parseInt(counts?.total_staff || "0", 10),
        totalMentors: parseInt(counts?.total_mentors || "0", 10),
        totalCourses: parseInt(counts?.total_courses || "0", 10),
        activeInternships: parseInt(counts?.active_internships || "0", 10),
        upcomingWorkshops: parseInt(counts?.upcoming_workshops || "0", 10),
        totalEnrollments: totalEnr,
        totalRevenue: parseFloat(counts?.total_revenue || "0"),
        pendingApprovals: parseInt(counts?.pending_approvals || "0", 10),
        certificatesIssued: parseInt(counts?.certificates_issued || "0", 10),
        completionRate: totalEnr > 0 ? Math.round((compEnr / totalEnr) * 100) : 0,
      },
      users: usersRes.rows,
      courses: coursesRes.rows,
      mentors: enrichedMentors,
      enrollments: enrollmentsRes.rows,
      payments: paymentsRes.rows,
      certificates: certificatesRes.rows,
      internships: internshipsRes.rows,
      internshipApplications: internshipAppsRes.rows,
      workshops: workshopsRes.rows,
      workshopRegistrations: workshopRegsRes.rows,
      collegeWorkshops: collegeWorkshopsRes.rows,
      collegeWorkshopRegistrations: collegeWorkshopRegsRes.rows,
      cms,
      auditLogs: auditRes.rows,
      cameraVerifications: cameraRes.rows,
      collegePartnerships: collegesRes.rows,
      supportTickets: ticketsRes.rows,
      emailLogs: emailLogsRes.rows,
      contactMessages: contactRes.rows,
      recommendations: recsRes.rows,
      prerequisites: prereqRes.rows,
      categories: categoriesRes.rows,
      monthlySeries: (monthlyRes.rows as Array<{ month: string; revenue: string; enrollments: string }>).map(
        (r) => ({
          month: r.month,
          revenue: parseFloat(r.revenue || "0"),
          enrollments: parseInt(r.enrollments || "0", 10),
        })
      ),
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Admin overview error:", err);
    return NextResponse.json({ error: "Failed to load admin overview" }, { status: 500 });
  }
}
