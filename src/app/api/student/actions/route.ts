import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";
import { createNotification, sendEmail } from "@/lib/notifications";
import {
  checkCourseCertificateEligibility,
  issueCourseCertificate,
} from "@/lib/certificates/generator";
import { assertMentorAvailableForCourse } from "@/lib/mentors/availability";
import {
  getModuleWeekWindowStatus,
  resolveModuleWeekNumber,
} from "@/lib/courses/week-schedule";

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(["student", "admin"]);
    const body = await req.json();
    const { action } = body;

    if (action === "submit_assignment") {
      const { assignmentId, courseId, submissionText, fileUrl } = body;

      if (user.role !== "admin") {
        const assignMod = await queryOne<{
          module_id: string | null;
          week_number: number | null;
          module_order: number | null;
        }>(
          `SELECT a.module_id, m.week_number, m.module_order
           FROM assignments a
           LEFT JOIN course_modules m ON m.id = a.module_id
           WHERE a.id = $1 AND a.course_id = $2`,
          [assignmentId, courseId]
        );
        const enrRow = await queryOne<{ enrolled_at: string | null }>(
          `SELECT COALESCE(enrolled_at, created_at)::text AS enrolled_at
           FROM enrollments WHERE user_id = $1 AND course_id = $2`,
          [user.id, courseId]
        );
        if (assignMod?.module_id && assignMod.module_order !== null && enrRow) {
          const weekNum = resolveModuleWeekNumber(assignMod.week_number, assignMod.module_order);
          const win = getModuleWeekWindowStatus({
            enrolledAt: enrRow.enrolled_at,
            weekNumber: weekNum,
          });
          if (win.isLocked) {
            return NextResponse.json(
              {
                error:
                  win.status === "upcoming"
                    ? `Week ${win.weekNumber} assignments open on ${new Date(win.opensAt).toLocaleDateString()}.`
                    : `Assignment locked: Week ${win.weekNumber} modules locked 14 days after opening (${new Date(win.closesAt).toLocaleDateString()}).`,
              },
              { status: 403 }
            );
          }
        }
      }

      await query(
        `INSERT INTO assignment_submissions (assignment_id, student_id, course_id, submission_text, file_url, status, submitted_at)
         VALUES ($1, $2, $3, $4, $5, 'submitted', NOW())
         ON CONFLICT (assignment_id, student_id)
         DO UPDATE SET submission_text = EXCLUDED.submission_text,
                       file_url = COALESCE(EXCLUDED.file_url, assignment_submissions.file_url),
                       status = 'submitted',
                       submitted_at = NOW()`,
        [assignmentId, user.id, courseId, submissionText, fileUrl || null]
      );

      // Notify mentor if assigned
      const enr = await queryOne<{ mentor_user_id: string | null }>(
        `SELECT m.user_id AS mentor_user_id
         FROM enrollments e
         LEFT JOIN mentors m ON m.id = e.assigned_mentor_id
         WHERE e.user_id = $1 AND e.course_id = $2`,
        [user.id, courseId]
      );
      if (enr?.mentor_user_id) {
        await createNotification({
          userId: enr.mentor_user_id,
          title: "Assignment Submitted",
          message: `${user.full_name} submitted an assignment for review.`,
          type: "info",
          linkUrl: "/mentor",
        });
      }

      const eligibility = await checkCourseCertificateEligibility(user.id, courseId);
      if (eligibility.eligible) {
        await query(
          `UPDATE enrollments
           SET status = 'completed', completed_at = COALESCE(completed_at, NOW()), progress_percent = 100, updated_at = NOW()
           WHERE user_id = $1 AND course_id = $2`,
          [user.id, courseId]
        );
      }

      return NextResponse.json({
        message: eligibility.eligible
          ? "Assignment submitted! All course requirements complete."
          : "Assignment submitted!",
        eligibility,
      });
    }

    if (action === "select_mentor") {
      const { enrollmentId, mentorId } = body;
      if (!enrollmentId || !mentorId) {
        return NextResponse.json(
          { error: "Enrollment and mentor selection are required." },
          { status: 400 }
        );
      }

      const enr = await queryOne<{
        id: string;
        course_id: string;
        course_title: string;
        fee_amount: string;
      }>(
        `SELECT e.id, e.course_id, c.title AS course_title, c.fee_amount::text
         FROM enrollments e
         JOIN courses c ON c.id = e.course_id
         WHERE e.id = $1 AND e.user_id = $2 AND e.status IN ('active', 'completed')`,
        [enrollmentId, user.id]
      );
      if (!enr) {
        return NextResponse.json({ error: "Enrollment not found" }, { status: 404 });
      }
      if (parseFloat(enr.fee_amount || "0") > 0) {
        return NextResponse.json(
          { error: "Mentor tracking applies to free courses. Paid courses are taught by assigned faculty lecturers." },
          { status: 400 }
        );
      }

      const mentor = await queryOne<{
        id: string;
        user_id: string;
        display_name: string;
        email: string;
      }>(
        `SELECT m.id, m.user_id, m.display_name, u.email
         FROM mentors m
         JOIN users u ON u.id = m.user_id
         WHERE m.id = $1 AND u.role = 'mentor' AND u.status = 'active'`,
        [mentorId]
      );
      if (!mentor) {
        return NextResponse.json({ error: "Selected mentor not found or inactive" }, { status: 404 });
      }

      const fixedCourseMentor = await queryOne<{ mentor_id: string; mentor_name: string }>(
        `SELECT cm.mentor_id, m.display_name AS mentor_name
         FROM course_mentors cm
         JOIN mentors m ON m.id = cm.mentor_id
         WHERE cm.course_id = $1
         ORDER BY cm.created_at DESC LIMIT 1`,
        [enr.course_id]
      );
      if (fixedCourseMentor && fixedCourseMentor.mentor_id !== mentor.id) {
        return NextResponse.json(
          {
            error: `This course already has a dedicated mentor (${fixedCourseMentor.mentor_name}). Only Admin can change a course's mentor.`,
          },
          { status: 409 }
        );
      }

      const check = await assertMentorAvailableForCourse(mentor.id, enr.course_id);
      if (!check.allowed) {
        return NextResponse.json({ error: check.reason }, { status: 409 });
      }

      if (!fixedCourseMentor) {
        await query(
          `INSERT INTO course_mentors (course_id, mentor_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [enr.course_id, mentor.id]
        );
      }

      await query(
        `UPDATE enrollments
         SET preferred_mentor_id = $1,
             assigned_mentor_id = $1,
             updated_at = NOW()
         WHERE id = $2 AND user_id = $3`,
        [mentor.id, enr.id, user.id]
      );

      await query(
        `UPDATE mentor_assignments
         SET status = 'reassigned'
         WHERE student_id = $1 AND course_id = $2 AND status = 'active'`,
        [user.id, enr.course_id]
      );
      await query(
        `INSERT INTO mentor_assignments (student_id, mentor_id, course_id, assigned_by, status, notes)
         VALUES ($1, $2, $3, $4, 'active', 'Selected by student in Student Learning Portal')`,
        [user.id, mentor.id, enr.course_id, user.id]
      );

      await createNotification({
        userId: mentor.user_id,
        title: "New Student Selected You as Mentor",
        message: `${user.full_name} selected you as their mentor for ${enr.course_title}.`,
        type: "info",
        linkUrl: "/mentor",
      });

      await sendEmail({
        to: mentor.email,
        subject: `New Learner Tracking: ${user.full_name} (${enr.course_title})`,
        templateName: "mentor_assignment",
        html: `<p>Hi ${mentor.display_name},</p><p><strong>${user.full_name}</strong> (${user.email}) selected you as their mentor for <strong>${enr.course_title}</strong>.</p><p>Open your Mentor Portal to track their modules, quizzes, and assignments.</p>`,
      });

      return NextResponse.json({
        message: `Mentor ${mentor.display_name} selected for ${enr.course_title}.`,
      });
    }

    if (action === "claim_certificate") {
      const { courseId } = body;
      const eligibility = await checkCourseCertificateEligibility(user.id, courseId);
      if (!eligibility.eligible) {
        return NextResponse.json(
          { error: "Not yet eligible", reasons: eligibility.reasons, eligibility },
          { status: 400 }
        );
      }
      const cert = await issueCourseCertificate({ userId: user.id, courseId });
      return NextResponse.json({ certificate: cert, message: "Certificate generated!" });
    }

    if (action === "apply_internship") {
      const { internshipId, motivation, portfolioUrl, skills } = body;
      await query(
        `INSERT INTO internship_applications (internship_id, student_id, motivation, portfolio_url, skills, status)
         VALUES ($1, $2, $3, $4, $5::jsonb, 'applied')
         ON CONFLICT (internship_id, student_id)
         DO UPDATE SET motivation = EXCLUDED.motivation, portfolio_url = EXCLUDED.portfolio_url`,
        [internshipId, user.id, motivation, portfolioUrl || null, JSON.stringify(skills || [])]
      );
      await createNotification({
        userId: user.id,
        title: "Internship Application Submitted",
        message: "Your internship application has been received and is under review.",
        type: "success",
      });
      return NextResponse.json({ message: "Application submitted!" });
    }

    if (action === "submit_internship_project") {
      const { internshipId, projectUrl, projectNotes } = body;
      await query(
        `UPDATE internship_enrollments
         SET project_submission_url = $1, project_notes = $2, status = 'submitted', progress_percent = 90
         WHERE internship_id = $3 AND student_id = $4`,
        [projectUrl, projectNotes, internshipId, user.id]
      );
      return NextResponse.json({ message: "Internship project submitted!" });
    }

    if (action === "register_workshop") {
      const { workshopId } = body;
      const ws = await queryOne<{ title: string; workshop_date: string }>(
        `SELECT title, workshop_date::text FROM workshops WHERE id = $1`,
        [workshopId]
      );
      if (!ws) return NextResponse.json({ error: "Workshop not found" }, { status: 404 });

      await query(
        `INSERT INTO workshop_registrations (workshop_id, user_id, attendance_status)
         VALUES ($1, $2, 'registered') ON CONFLICT DO NOTHING`,
        [workshopId, user.id]
      );
      await sendEmail({
        to: user.email,
        subject: `Workshop Registered: ${ws.title}`,
        templateName: "workshop_registration",
        html: `<p>Hi ${user.full_name}, your seat for <strong>${ws.title}</strong> is confirmed!</p>`,
      });
      return NextResponse.json({ message: "Registered for workshop!" });
    }

    if (action === "book_mentor_meeting") {
      const { mentorId, courseId, scheduledAt, topic } = body;
      await query(
        `INSERT INTO mentor_meetings (mentor_id, student_id, course_id, scheduled_at, topic, meeting_link, status)
         VALUES ($1, $2, $3, $4, $5, 'https://meet.grinditup.edu/session-room', 'requested')`,
        [mentorId, user.id, courseId || null, scheduledAt, topic]
      );
      return NextResponse.json({ message: "Mentor meeting requested!" });
    }

    if (action === "toggle_wishlist") {
      const { courseId } = body;
      const exists = await queryOne<{ id: string }>(
        `SELECT id FROM wishlists WHERE user_id = $1 AND course_id = $2`,
        [user.id, courseId]
      );
      if (exists) {
        await query(`DELETE FROM wishlists WHERE id = $1`, [exists.id]);
        return NextResponse.json({ wished: false });
      }
      await query(`INSERT INTO wishlists (user_id, course_id) VALUES ($1, $2)`, [
        user.id,
        courseId,
      ]);
      return NextResponse.json({ wished: true });
    }

    if (action === "submit_review") {
      const { courseId, rating, title, comment } = body;
      await query(
        `INSERT INTO reviews (user_id, course_id, rating, title, comment, status)
         VALUES ($1, $2, $3, $4, $5, 'approved')
         ON CONFLICT (user_id, course_id)
         DO UPDATE SET rating = $3, title = $4, comment = $5`,
        [user.id, courseId, Number(rating || 5), title, comment]
      );
      return NextResponse.json({ message: "Review published!" });
    }

    if (action === "create_forum_thread") {
      const { courseId, title, content } = body;
      await query(
        `INSERT INTO forum_threads (course_id, author_id, title, content) VALUES ($1, $2, $3, $4)`,
        [courseId, user.id, title, content]
      );
      return NextResponse.json({ message: "Question posted to course forum!" });
    }

    if (action === "reply_forum") {
      const { threadId, content } = body;
      await query(
        `INSERT INTO forum_replies (thread_id, author_id, content) VALUES ($1, $2, $3)`,
        [threadId, user.id, content]
      );
      return NextResponse.json({ message: "Reply posted!" });
    }

    if (action === "create_ticket") {
      const { subject, category, priority, description } = body;
      await query(
        `INSERT INTO support_tickets (user_id, subject, category, priority, description)
         VALUES ($1, $2, $3, $4, $5)`,
        [user.id, subject, category || "general", priority || "medium", description]
      );
      return NextResponse.json({ message: "Support ticket submitted!" });
    }

    if (action === "update_portfolio") {
      const { headline, summary, skills, projects, isPublic, showCertificates, showInternships } = body;
      await query(
        `UPDATE student_portfolios
         SET headline = COALESCE($1, headline),
             summary = COALESCE($2, summary),
             skills = COALESCE($3::jsonb, skills),
             projects = COALESCE($4::jsonb, projects),
             is_public = COALESCE($5, is_public),
             show_certificates = COALESCE($6, show_certificates),
             show_internships = COALESCE($7, show_internships),
             updated_at = NOW()
         WHERE user_id = $8`,
        [
          headline ?? null,
          summary ?? null,
          skills ? JSON.stringify(skills) : null,
          projects ? JSON.stringify(projects) : null,
          isPublic ?? null,
          showCertificates ?? null,
          showInternships ?? null,
          user.id,
        ]
      );
      return NextResponse.json({ message: "Portfolio updated!" });
    }

    if (action === "mark_notifications_read") {
      await query(`UPDATE notifications SET is_read = TRUE WHERE user_id = $1`, [user.id]);
      return NextResponse.json({ message: "All notifications marked read" });
    }

    return NextResponse.json({ error: "Unknown student action" }, { status: 400 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Student action error:", err);
    return NextResponse.json({ error: "Student action failed" }, { status: 500 });
  }
}
