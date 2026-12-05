import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";

export async function POST(req: NextRequest) {
  try {
    await requireRole(["admin"]);
    const body = await req.json();
    const {
      collegeName,
      city,
      state,
      contactPerson,
      contactEmail,
      contactPhone,
      batchName,
      assignedCourseId,
      studentCount,
    } = body;

    if (!collegeName || !contactPerson || !contactEmail || !batchName) {
      return NextResponse.json({ error: "Missing required partnership fields" }, { status: 400 });
    }

    const row = await queryOne<{ id: string }>(
      `INSERT INTO college_partnerships (
         college_name, city, state, contact_person, contact_email, contact_phone,
         batch_name, assigned_course_id, student_count, status
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'active')
       RETURNING id`,
      [
        collegeName,
        city || "Bengaluru",
        state || "Karnataka",
        contactPerson,
        contactEmail,
        contactPhone || null,
        batchName,
        assignedCourseId || null,
        Number(studentCount || 0),
      ]
    );

    return NextResponse.json({ id: row!.id, message: "College partnership added" }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to create partnership" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requireRole(["admin"]);
    const body = await req.json();
    const { action } = body;

    if (action === "review_camera") {
      const { verificationId, reviewStatus, reviewNotes } = body;
      const admin = await requireRole(["admin"]);
      await query(
        `UPDATE camera_verifications
         SET review_status = $1, review_notes = $2, reviewed_by = $3
         WHERE id = $4`,
        [reviewStatus, reviewNotes || null, admin.id, verificationId]
      );
      return NextResponse.json({ message: "Camera assessment reviewed" });
    }

    if (action === "update_ticket") {
      const { ticketId, status, resolutionNotes } = body;
      await query(
        `UPDATE support_tickets SET status = $1, resolution_notes = $2, updated_at = NOW() WHERE id = $3`,
        [status, resolutionNotes || null, ticketId]
      );
      return NextResponse.json({ message: "Support ticket updated" });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}
