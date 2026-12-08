import { NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";
import { ensureFacultyMentorProfiles, getMentorCourseLocks } from "@/lib/mentors/availability";

export async function GET() {
  try {
    const user = await requireRole(["student", "admin"]);
    await ensureFacultyMentorProfiles();

    const [
      profile,
      enrollmentsRes,
      pendingAssignmentsRes,
      upcomingExamsRes,
      certificatesRes,
      workshopsRes,
      myWorkshopsRes,
      internshipsRes,
      myInternshipsRes,
      notificationsRes,
      portfolio,
      meetingsRes,
      wishlistRes,
      ticketsRes,
      careersRes,
      leaderboardRes,
      allCoursesRes,
      prereqsRes,
      recsRes,
      mentorsRes,
    ] = await Promise.all([
      queryOne(
        `SELECT sp.*, u.full_name, u.email, u.phone, u.avatar_url
         FROM users u
         LEFT JOIN student_profiles sp ON sp.user_id = u.id
         WHERE u.id = $1`,
        [user.id]
      ),
      query<{
        id: string;
        course_id: string;
        status: string;
        progress_percent: string;
        title: string;
        slug: string;
        duration: string;
        fee_amount: string;
        image_url: string | null;
        mentor_name: string | null;
        mentor_id: string | null;
        mentor_email: string | null;
        course_mentor_id: string | null;
        faculty_name: string | null;
      }>(
        `SELECT e.id, e.course_id, e.status, e.progress_percent::text,
                c.title, c.slug, c.duration, c.fee_amount::text, c.image_url,
                COALESCE(
                  m.display_name,
                  (SELECT m2.display_name FROM course_mentors cm JOIN mentors m2 ON m2.id = cm.mentor_id WHERE cm.course_id = c.id ORDER BY cm.created_at DESC LIMIT 1)
                ) AS mentor_name,
                COALESCE(
                  m.id,
                  (SELECT cm.mentor_id FROM course_mentors cm WHERE cm.course_id = c.id ORDER BY cm.created_at DESC LIMIT 1)
                ) AS mentor_id,
                mu.email AS mentor_email,
                (SELECT cm.mentor_id FROM course_mentors cm WHERE cm.course_id = c.id ORDER BY cm.created_at DESC LIMIT 1) AS course_mentor_id,
                inst.full_name AS faculty_name
         FROM enrollments e
         JOIN courses c ON c.id = e.course_id
         LEFT JOIN mentors m ON m.id = COALESCE(e.assigned_mentor_id, e.preferred_mentor_id)
         LEFT JOIN users mu ON mu.id = m.user_id
         LEFT JOIN users inst ON inst.id = c.instructor_id
         WHERE e.user_id = $1 AND e.status IN ('active', 'completed')
         ORDER BY e.updated_at DESC`,
        [user.id]
      ),
      query(
        `SELECT a.id, a.title, a.due_date::text, c.title AS course_title, c.slug AS course_slug,
                COALESCE(s.status, 'pending') AS submission_status, s.feedback, s.score
         FROM enrollments e
         JOIN courses c ON c.id = e.course_id
         JOIN assignments a ON a.course_id = c.id
         LEFT JOIN assignment_submissions s ON s.assignment_id = a.id AND s.student_id = $1
         WHERE e.user_id = $1 AND e.status IN ('active', 'completed')
         ORDER BY a.due_date ASC NULLS LAST`,
        [user.id]
      ),
      query(
        `SELECT ex.id, ex.title, ex.pass_percentage::text, ex.duration_minutes, ex.camera_required,
                c.title AS course_title, c.slug AS course_slug,
                COALESCE((SELECT MAX(qa.score_percent) FROM quiz_attempts qa WHERE qa.exam_id = ex.id AND qa.user_id = $1), 0) AS best_score,
                EXISTS(SELECT 1 FROM quiz_attempts qa WHERE qa.exam_id = ex.id AND qa.user_id = $1 AND qa.passed = TRUE) AS passed
         FROM enrollments e
         JOIN courses c ON c.id = e.course_id
         JOIN main_examinations ex ON ex.course_id = c.id
         WHERE e.user_id = $1 AND e.status = 'active'
         ORDER BY ex.is_final_exam ASC, ex.created_at ASC`,
        [user.id]
      ),
      query(
        `SELECT * FROM certificates WHERE user_id = $1 ORDER BY created_at DESC`,
        [user.id]
      ),
      query(`SELECT * FROM workshops WHERE status IN ('upcoming', 'live') ORDER BY workshop_date ASC`),
      query(
        `SELECT wr.*, w.title, w.workshop_date::text, w.meeting_link, w.mode
         FROM workshop_registrations wr
         JOIN workshops w ON w.id = wr.workshop_id
         WHERE wr.user_id = $1`,
        [user.id]
      ),
      query(`SELECT * FROM internship_programs WHERE status IN ('approved', 'active') ORDER BY created_at ASC`),
      query(
        `SELECT ia.id, ia.internship_id, ia.status AS application_status, ip.title, ip.duration, ip.internship_type,
                ie.progress_percent, ie.status AS enrollment_status, ie.project_submission_url, ie.mentor_feedback
         FROM internship_applications ia
         JOIN internship_programs ip ON ip.id = ia.internship_id
         LEFT JOIN internship_enrollments ie ON ie.application_id = ia.id
         WHERE ia.student_id = $1`,
        [user.id]
      ),
      query(
        `SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 30`,
        [user.id]
      ),
      queryOne(`SELECT * FROM student_portfolios WHERE user_id = $1`, [user.id]),
      query(
        `SELECT mm.*, m.display_name AS mentor_name
         FROM mentor_meetings mm
         JOIN mentors m ON m.id = mm.mentor_id
         WHERE mm.student_id = $1
         ORDER BY mm.scheduled_at DESC`,
        [user.id]
      ),
      query(
        `SELECT w.id, c.id AS course_id, c.title, c.slug, c.duration, c.fee_amount::text
         FROM wishlists w
         JOIN courses c ON c.id = w.course_id
         WHERE w.user_id = $1`,
        [user.id]
      ),
      query(
        `SELECT * FROM support_tickets WHERE user_id = $1 ORDER BY created_at DESC`,
        [user.id]
      ),
      query(`SELECT * FROM career_opportunities WHERE is_active = TRUE ORDER BY created_at DESC`),
      query(
        `SELECT u.full_name, sp.skill_points, sp.learning_streak, sp.badges
         FROM student_profiles sp
         JOIN users u ON u.id = sp.user_id
         ORDER BY sp.skill_points DESC LIMIT 10`
      ),
      query(
        `SELECT c.id, c.title, c.slug, c.duration, c.fee_amount::text, c.course_type, c.image_url, cat.name AS category_name
         FROM courses c
         LEFT JOIN course_categories cat ON cat.id = c.category_id
         WHERE c.status = 'approved' AND c.is_published = TRUE`
      ),
      query(`SELECT course_id, prerequisite_course_id FROM course_prerequisites`),
      query(
        `SELECT cr.course_id, cr.recommended_course_id, cr.relationship_type, cr.benefit_summary,
                c.title, c.slug, c.duration, c.fee_amount::text
         FROM course_recommendations cr
         JOIN courses c ON c.id = cr.recommended_course_id
         WHERE c.status = 'approved' AND c.is_published = TRUE`
      ),
      query(
        `SELECT m.id, m.display_name, m.qualification, m.experience_years, m.specialization, m.availability_status
         FROM mentors m
         JOIN users u ON u.id = m.user_id
         WHERE u.role = 'mentor' AND u.status = 'active'
         ORDER BY m.display_name ASC`
      ),
    ]);

    // Build smart recommendations preventing courses with unmet prerequisites
    const completedSet = new Set(
      enrollmentsRes.rows.filter((e) => e.status === "completed").map((e) => e.course_id)
    );
    const enrolledSet = new Set(enrollmentsRes.rows.map((e) => e.course_id));
    const prereqMap = new Map<string, string[]>();
    for (const p of prereqsRes.rows as Array<{ course_id: string; prerequisite_course_id: string }>) {
      const list = prereqMap.get(p.course_id) ?? [];
      list.push(p.prerequisite_course_id);
      prereqMap.set(p.course_id, list);
    }

    const recommendedCourses = (
      recsRes.rows as Array<{
        course_id: string;
        recommended_course_id: string;
        relationship_type: string;
        benefit_summary: string;
        title: string;
        slug: string;
        duration: string;
        fee_amount: string;
      }>
    )
      .filter((r) => !enrolledSet.has(r.recommended_course_id))
      .filter((r) => {
        const reqs = prereqMap.get(r.recommended_course_id) ?? [];
        // Prevent recommendations of courses with unmet prerequisites
        return reqs.every((reqId) => completedSet.has(reqId));
      });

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

    return NextResponse.json({
      profile,
      enrollments: enrollmentsRes.rows,
      assignments: pendingAssignmentsRes.rows,
      exams: upcomingExamsRes.rows,
      certificates: certificatesRes.rows,
      workshops: workshopsRes.rows,
      myWorkshops: myWorkshopsRes.rows,
      internships: internshipsRes.rows,
      myInternships: myInternshipsRes.rows,
      notifications: notificationsRes.rows,
      portfolio,
      meetings: meetingsRes.rows,
      wishlist: wishlistRes.rows,
      tickets: ticketsRes.rows,
      careers: careersRes.rows,
      leaderboard: leaderboardRes.rows,
      recommendedCourses,
      catalogCourses: allCoursesRes.rows,
      mentors: enrichedMentors,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Student overview error:", err);
    return NextResponse.json({ error: "Failed to load student overview" }, { status: 500 });
  }
}
