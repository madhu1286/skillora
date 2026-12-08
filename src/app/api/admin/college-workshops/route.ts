import { NextRequest, NextResponse } from "next/server";
import { ensureCollegeWorkshopColumns, query, queryOne } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";
import { issueCollegeWorkshopCertificate } from "@/lib/certificates/generator";
import { logAudit } from "@/lib/audit";
import { revalidatePublicPages } from "@/lib/cache";
import { slugify } from "@/lib/utils";

export async function GET() {
  try {
    await requireRole(["admin", "staff"]);
    await ensureCollegeWorkshopColumns();

    const [workshopsRes, regsRes] = await Promise.all([
      query(`SELECT * FROM college_workshops ORDER BY workshop_date ASC, created_at DESC`),
      query(
        `SELECT r.*, w.title AS workshop_title, w.workshop_date::text AS workshop_date
         FROM college_workshop_registrations r
         JOIN college_workshops w ON w.id = r.workshop_id
         ORDER BY r.registered_at DESC`
      ),
    ]);

    return NextResponse.json({
      collegeWorkshops: workshopsRes.rows,
      registrations: regsRes.rows,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[admin/college-workshops] GET error:", err);
    return NextResponse.json({ error: "Failed to load college workshops" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireRole(["admin", "staff"]);
    await ensureCollegeWorkshopColumns();
    const body = await req.json();

    const title = String(body.title || "").trim();
    const workshopDate = String(body.workshopDate || "").trim();
    const daysCount = Math.max(1, Number(body.daysCount || 1));
    const daysLabel =
      String(body.daysLabel || "").trim() ||
      `${daysCount} ${daysCount === 1 ? "Day" : "Days"}`;
    const scheduleDetails = String(body.scheduleDetails || "").trim() || null;
    const membersGoing = String(body.membersGoing || "").trim() || null;
    const venueCollege = String(body.venueCollege || "").trim() || null;
    const whatsappGroupLink = String(body.whatsappGroupLink || "").trim() || null;
    const isPublished = body.isPublished === undefined ? true : Boolean(body.isPublished);

    if (!title || !workshopDate) {
      return NextResponse.json(
        { error: "Workshop title and date are required." },
        { status: 400 }
      );
    }

    const slug = `${slugify(title)}-${Date.now().toString(36).slice(-4)}`;
    const row = await queryOne<{ id: string }>(
      `INSERT INTO college_workshops (
         title, slug, workshop_date, days_count, days_label, schedule_details,
         members_going, venue_college, whatsapp_group_link, is_published, status, created_by
       ) VALUES ($1, $2, $3::date, $4, $5, $6, $7, $8, $9, $10, 'upcoming', $11)
       RETURNING id`,
      [
        title,
        slug,
        workshopDate,
        daysCount,
        daysLabel,
        scheduleDetails,
        membersGoing,
        venueCollege,
        whatsappGroupLink,
        isPublished,
        admin.id,
      ]
    );

    await logAudit({
      actorId: admin.id,
      actorRole: admin.role,
      action: "COLLEGE_WORKSHOP_CREATED",
      entityType: "college_workshop",
      entityId: row!.id,
      details: { title, workshopDate, daysCount, isPublished },
    });

    revalidatePublicPages();

    return NextResponse.json(
      { id: row!.id, message: "College workshop scheduled!" },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[admin/college-workshops] POST error:", err);
    return NextResponse.json({ error: "Failed to schedule college workshop" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireRole(["admin", "staff"]);
    await ensureCollegeWorkshopColumns();
    const body = await req.json();
    const {
      action,
      workshopId,
      registrationId,
      certificateType,
      status,
      isPublished,
      title,
      workshopDate,
      daysCount,
      daysLabel,
      scheduleDetails,
      membersGoing,
      venueCollege,
      whatsappGroupLink,
    } = body;

    if (action === "toggle_publish" && workshopId) {
      await query(
        `UPDATE college_workshops SET is_published = $1, updated_at = NOW() WHERE id = $2`,
        [Boolean(isPublished), workshopId]
      );
      revalidatePublicPages();
      return NextResponse.json({
        message: Boolean(isPublished)
          ? "College workshop published to public portal"
          : "College workshop unpublished",
      });
    }

    if (action === "update" && workshopId) {
      const normalizedDaysCount = Math.max(1, Number(daysCount || 1));
      const normalizedDaysLabel =
        String(daysLabel || "").trim() ||
        `${normalizedDaysCount} ${normalizedDaysCount === 1 ? "Day" : "Days"}`;
      await query(
        `UPDATE college_workshops
         SET title = COALESCE(NULLIF($1, ''), title),
             workshop_date = COALESCE(NULLIF($2, '')::date, workshop_date),
             days_count = $3,
             days_label = $4,
             schedule_details = $5,
             members_going = $6,
             venue_college = $7,
             whatsapp_group_link = $8,
             updated_at = NOW()
         WHERE id = $9`,
        [
          String(title || "").trim(),
          String(workshopDate || "").trim(),
          normalizedDaysCount,
          normalizedDaysLabel,
          String(scheduleDetails || "").trim() || null,
          String(membersGoing || "").trim() || null,
          String(venueCollege || "").trim() || null,
          String(whatsappGroupLink || "").trim() || null,
          workshopId,
        ]
      );
      revalidatePublicPages();
      return NextResponse.json({ message: "College workshop updated!" });
    }

    if (action === "approve_certificate" && registrationId) {
      const cert = await issueCollegeWorkshopCertificate({
        registrationId,
        certificateType: certificateType || "participation",
        issuedBy: admin.id,
      });
      await logAudit({
        actorId: admin.id,
        actorRole: admin.role,
        action: "COLLEGE_WORKSHOP_CERTIFICATE_ISSUED",
        entityType: "college_workshop_registration",
        entityId: registrationId,
        details: {
          certificateCode: cert.certificate_code,
          certificateType: certificateType || "participation",
        },
      });
      return NextResponse.json({
        message: `Certificate ${cert.certificate_code} issued & emailed!`,
        certificate: cert,
      });
    }

    if (action === "approve_all_certificates" && workshopId) {
      const pendingRes = await query<{ id: string }>(
        `SELECT id FROM college_workshop_registrations
         WHERE workshop_id = $1 AND certificate_issued = FALSE`,
        [workshopId]
      );

      let issuedCount = 0;
      for (const row of pendingRes.rows) {
        await issueCollegeWorkshopCertificate({
          registrationId: row.id,
          certificateType: certificateType || "participation",
          issuedBy: admin.id,
        });
        issuedCount += 1;
      }

      await query(
        `UPDATE college_workshops SET status = 'completed', updated_at = NOW() WHERE id = $1`,
        [workshopId]
      );
      revalidatePublicPages();

      await logAudit({
        actorId: admin.id,
        actorRole: admin.role,
        action: "COLLEGE_WORKSHOP_COMPLETED_CERTIFICATES_ISSUED",
        entityType: "college_workshop",
        entityId: workshopId,
        details: { issuedCount, certificateType: certificateType || "participation" },
      });

      return NextResponse.json({
        message: `Issued & emailed ${issuedCount} college workshop certificate(s)!`,
        issuedCount,
      });
    }

    if (!workshopId || !status) {
      return NextResponse.json({ error: "workshopId and status are required" }, { status: 400 });
    }
    await query(
      `UPDATE college_workshops SET status = $1, updated_at = NOW() WHERE id = $2`,
      [status, workshopId]
    );
    revalidatePublicPages();
    return NextResponse.json({ message: "College workshop status updated" });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[admin/college-workshops] PATCH error:", err);
    return NextResponse.json({ error: "Failed to update college workshop" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const admin = await requireRole(["admin", "staff"]);
    await ensureCollegeWorkshopColumns();
    const workshopId = req.nextUrl.searchParams.get("id");
    if (!workshopId) {
      return NextResponse.json({ error: "Workshop id is required" }, { status: 400 });
    }

    const existing = await queryOne<{ id: string; title: string }>(
      `SELECT id, title FROM college_workshops WHERE id = $1`,
      [workshopId]
    );
    if (!existing) {
      return NextResponse.json({ error: "College workshop not found" }, { status: 404 });
    }

    await query(`DELETE FROM college_workshops WHERE id = $1`, [workshopId]);

    await logAudit({
      actorId: admin.id,
      actorRole: admin.role,
      action: "COLLEGE_WORKSHOP_DELETED",
      entityType: "college_workshop",
      entityId: workshopId,
      details: { title: existing.title },
    });

    revalidatePublicPages();

    return NextResponse.json({ message: `College workshop "${existing.title}" deleted` });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[admin/college-workshops] DELETE error:", err);
    return NextResponse.json({ error: "Failed to delete college workshop" }, { status: 500 });
  }
}
