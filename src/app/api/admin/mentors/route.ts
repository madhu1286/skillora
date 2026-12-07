import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";
import { createNotification, sendEmail } from "@/lib/notifications";
import { logAudit } from "@/lib/audit";
import { revalidatePublicPages } from "@/lib/cache";

export async function POST(req: NextRequest) {
  try {
    const admin = await requireRole(["admin"]);
    const body = await req.json();
    const { action } = body;

    if (action === "assign_student") {
      const { enrollmentId, mentorId } = body;
      const enr = await queryOne<{
        user_id: string;
        course_id: string;
        student_name: string;
        student_email: string;
        course_title: string;
      }>(
        `SELECT e.user_id, e.course_id, u.full_name AS student_name, u.email AS student_email, c.title AS course_title
         FROM enrollments e
         JOIN users u ON u.id = e.user_id
         JOIN courses c ON c.id = e.course_id
         WHERE e.id = $1`,
        [enrollmentId]
      );
      const mentor = await queryOne<{
        id: string;
        user_id: string;
        display_name: string;
        email: string;
      }>(
        `SELECT m.id, m.user_id, m.display_name, u.email
         FROM mentors m JOIN users u ON u.id = m.user_id
         WHERE m.id = $1`,
        [mentorId]
      );
      if (!enr || !mentor) {
        return NextResponse.json({ error: "Enrollment or mentor not found" }, { status: 404 });
      }

      await query(
        `UPDATE enrollments SET assigned_mentor_id = $1, updated_at = NOW() WHERE id = $2`,
        [mentorId, enrollmentId]
      );

      await query(
        `INSERT INTO mentor_assignments (student_id, mentor_id, course_id, assigned_by, status)
         VALUES ($1, $2, $3, $4, 'active')`,
        [enr.user_id, mentorId, enr.course_id, admin.id]
      );

      // Email Mentor's Gmail & notify student + mentor
      await sendEmail({
        to: mentor.email,
        subject: `New Student Assigned: ${enr.student_name} (${enr.course_title})`,
        templateName: "mentor_assignment",
        html: `
          <h2>New Mentee Assigned on Grindit Up</h2>
          <p>Hi ${mentor.display_name},</p>
          <p><strong>${enr.student_name}</strong> (${enr.student_email}) has been assigned to you for <strong>${enr.course_title}</strong>.</p>
          <p>Visit your Faculty Portal to review their progress and upcoming assignments.</p>
        `,
        payload: { studentId: enr.user_id, courseId: enr.course_id },
      });

      await createNotification({
        userId: mentor.user_id,
        title: "New Student Assigned",
        message: `${enr.student_name} has been assigned to you for ${enr.course_title}.`,
        type: "info",
        linkUrl: "/mentor",
      });

      await createNotification({
        userId: enr.user_id,
        title: "Mentor Assigned!",
        message: `${mentor.display_name} has been assigned as your mentor for ${enr.course_title}.`,
        type: "success",
        linkUrl: "/student",
      });

      await logAudit({
        actorId: admin.id,
        actorRole: admin.role,
        action: "MENTOR_ASSIGNED",
        entityType: "enrollment",
        entityId: enrollmentId,
        details: { student: enr.student_name, mentor: mentor.display_name },
      });

      return NextResponse.json({ message: "Mentor assigned & notified via email" });
    }

    if (action === "assign_course") {
      const { courseId, mentorId } = body;
      if (!courseId) {
        return NextResponse.json({ error: "courseId is required" }, { status: 400 });
      }
      await query(`DELETE FROM course_mentors WHERE course_id = $1`, [courseId]);
      if (mentorId) {
        await query(
          `INSERT INTO course_mentors (course_id, mentor_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [courseId, mentorId]
        );
        await query(
          `UPDATE enrollments
           SET assigned_mentor_id = COALESCE(assigned_mentor_id, $1), updated_at = NOW()
           WHERE course_id = $2`,
          [mentorId, courseId]
        );
      }
      revalidatePublicPages();
      return NextResponse.json({ message: mentorId ? "Course mentor assigned" : "Course mentor cleared" });
    }

    if (action === "set_availability") {
      const { mentorId, availabilityStatus } = body;
      await query(
        `UPDATE mentors SET availability_status = $1, updated_at = NOW() WHERE id = $2`,
        [availabilityStatus, mentorId]
      );
      revalidatePublicPages();
      return NextResponse.json({ message: "Mentor availability updated" });
    }

    return NextResponse.json({ error: "Unknown mentor action" }, { status: 400 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Mentor operation failed" }, { status: 500 });
  }
}
