import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";
import { createNotification, sendEmail } from "@/lib/notifications";

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(["mentor", "admin"]);
    const body = await req.json();
    const { action } = body;

    const mentor = await queryOne<{ id: string }>(
      `SELECT id FROM mentors WHERE user_id = $1`,
      [user.id]
    );

    if (action === "send_reminder") {
      const { studentId, courseId, message, assignmentTitle } = body;
      if (user.role === "mentor") {
        const assigned = await queryOne<{ id: string }>(
          `SELECT e.id FROM enrollments e
           JOIN courses c ON c.id = e.course_id
           WHERE e.user_id = $1 AND e.course_id = $2 AND c.fee_amount <= 0
             AND (e.assigned_mentor_id = $3
                  OR (e.assigned_mentor_id IS NULL AND e.preferred_mentor_id = $3)
                  OR (e.assigned_mentor_id IS NULL AND e.preferred_mentor_id IS NULL
                      AND EXISTS (SELECT 1 FROM course_mentors cm WHERE cm.course_id = e.course_id AND cm.mentor_id = $3)))`,
          [studentId, courseId, mentor?.id ?? null]
        );
        if (!assigned) {
          return NextResponse.json(
            { error: "Forbidden: student is not assigned to you" },
            { status: 403 }
          );
        }
      }

      const st = await queryOne<{ full_name: string; email: string }>(
        `SELECT full_name, email FROM users WHERE id = $1`,
        [studentId]
      );
      if (!st) return NextResponse.json({ error: "Student not found" }, { status: 404 });

      const reminderMsg =
        message ||
        `Please complete your pending assignment${assignmentTitle ? ` (${assignmentTitle})` : ""} and continue your course progress.`;

      await createNotification({
        userId: studentId,
        title: `Assignment Reminder from Mentor ${user.full_name}`,
        message: reminderMsg,
        type: "warning",
        linkUrl: "/student",
      });

      await sendEmail({
        to: st.email,
        subject: `Grindit Up Mentor Reminder: Complete Your Assignment`,
        templateName: "mentor_assignment_reminder",
        html: `<p>Hi ${st.full_name},</p><p>Your Mentor <strong>${user.full_name}</strong> sent a reminder regarding your progress:</p><blockquote>${reminderMsg}</blockquote><p>Sign in to your Student Portal to complete and submit your work.</p>`,
      });

      return NextResponse.json({ message: `Reminder sent to ${st.full_name}` });
    }

    if (action === "review_submission") {
      const { submissionId, status, score, feedback } = body;
      const sub = await queryOne<{
        id: string;
        student_id: string;
        course_id: string;
        assignment_title: string;
        email: string;
        full_name: string;
      }>(
        `SELECT s.id, s.student_id, s.course_id, a.title AS assignment_title, u.email, u.full_name
         FROM assignment_submissions s
         JOIN assignments a ON a.id = s.assignment_id
         JOIN users u ON u.id = s.student_id
         WHERE s.id = $1`,
        [submissionId]
      );
      if (!sub) return NextResponse.json({ error: "Submission not found" }, { status: 404 });

      if (user.role === "mentor") {
        const assigned = await queryOne<{ id: string }>(
          `SELECT e.id FROM enrollments e
           JOIN courses c ON c.id = e.course_id
           WHERE e.user_id = $1 AND e.course_id = $2 AND c.fee_amount <= 0
             AND (e.assigned_mentor_id = $3
                  OR (e.assigned_mentor_id IS NULL AND e.preferred_mentor_id = $3)
                  OR (e.assigned_mentor_id IS NULL AND e.preferred_mentor_id IS NULL
                      AND EXISTS (SELECT 1 FROM course_mentors cm WHERE cm.course_id = e.course_id AND cm.mentor_id = $3)))`,
          [sub.student_id, sub.course_id, mentor?.id ?? null]
        );
        if (!assigned) {
          return NextResponse.json(
            { error: "Forbidden: student is not assigned to you" },
            { status: 403 }
          );
        }
      }

      await query(
        `UPDATE assignment_submissions
         SET status = $1, score = $2, feedback = $3, reviewed_by = $4, reviewed_at = NOW()
         WHERE id = $5`,
        [status, score ? Number(score) : null, feedback || "", user.id, submissionId]
      );

      await createNotification({
        userId: sub.student_id,
        title: `Assignment ${status.replace("_", " ").toUpperCase()}`,
        message: `Mentor updated "${sub.assignment_title}": ${feedback || status}`,
        type: status === "approved" ? "success" : "warning",
        linkUrl: "/student",
      });

      return NextResponse.json({ message: "Assignment status updated" });
    }

    return NextResponse.json({ error: "Unknown mentor action" }, { status: 400 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Mentor action error:", err);
    return NextResponse.json({ error: "Mentor action failed" }, { status: 500 });
  }
}
