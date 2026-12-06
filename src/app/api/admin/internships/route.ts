import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";
import { createNotification } from "@/lib/notifications";
import { slugify } from "@/lib/utils";
import { revalidatePublicPages } from "@/lib/cache";

export async function POST(req: NextRequest) {
  try {
    await requireRole(["admin"]);
    const body = await req.json();
    const {
      title,
      description,
      category,
      internshipType,
      duration,
      feeAmount,
      seatsTotal,
      requiredSkills,
      instructorId,
      mentorId,
    } = body;

    if (!title || !description || !duration) {
      return NextResponse.json({ error: "Missing required internship fields" }, { status: 400 });
    }

    const slug = `${slugify(title)}-${Date.now().toString(36).slice(-4)}`;
    const row = await queryOne<{ id: string }>(
      `INSERT INTO internship_programs (
         title, slug, description, category, internship_type, duration,
         fee_amount, seats_total, required_skills, instructor_id, mentor_id, status
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11, 'active')
       RETURNING id`,
      [
        title,
        slug,
        description,
        category || "Engineering",
        internshipType || "short_term",
        duration,
        Number(feeAmount || 0),
        Number(seatsTotal || 30),
        JSON.stringify(requiredSkills || []),
        instructorId || null,
        mentorId || null,
      ]
    );

    revalidatePublicPages();

    return NextResponse.json({ id: row!.id, message: "Internship created" }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to create internship" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireRole(["admin"]);
    const body = await req.json();
    const { applicationId, status } = body;

    const app = await queryOne<{
      id: string;
      internship_id: string;
      student_id: string;
      title: string;
    }>(
      `SELECT ia.id, ia.internship_id, ia.student_id, ip.title
       FROM internship_applications ia
       JOIN internship_programs ip ON ip.id = ia.internship_id
       WHERE ia.id = $1`,
      [applicationId]
    );
    if (!app) return NextResponse.json({ error: "Application not found" }, { status: 404 });

    await query(
      `UPDATE internship_applications SET status = $1, reviewed_by = $2, updated_at = NOW() WHERE id = $3`,
      [status, admin.id, applicationId]
    );

    if (status === "approved") {
      await query(
        `INSERT INTO internship_enrollments (internship_id, student_id, application_id, status)
         VALUES ($1, $2, $3, 'active') ON CONFLICT DO NOTHING`,
        [app.internship_id, app.student_id, app.id]
      );
      await query(
        `UPDATE internship_programs SET seats_filled = seats_filled + 1 WHERE id = $1`,
        [app.internship_id]
      );
    }

    await createNotification({
      userId: app.student_id,
      title: `Internship Application ${status.toUpperCase()}`,
      message: `Your application for ${app.title} has been ${status}.`,
      type: status === "approved" ? "success" : "info",
      linkUrl: "/student",
    });

    return NextResponse.json({ message: `Application ${status}` });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to review application" }, { status: 500 });
  }
}
