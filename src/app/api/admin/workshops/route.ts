import { NextRequest, NextResponse } from "next/server";
import { ensureWorkshopCommunityColumns, query, queryOne } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";
import { issueWorkshopCertificate } from "@/lib/certificates/generator";
import { logAudit } from "@/lib/audit";
import { slugify } from "@/lib/utils";
import { revalidatePublicPages } from "@/lib/cache";

export async function POST(req: NextRequest) {
  try {
    const admin = await requireRole(["admin", "staff"]);
    await ensureWorkshopCommunityColumns();
    const body = await req.json();
    const {
      title,
      description,
      speakerName,
      speakerRole,
      workshopDate,
      durationMinutes,
      mode,
      seatLimit,
      feeAmount,
      meetingLink,
      whatsappGroupLink,
    } = body;

    if (!title || !speakerName || !workshopDate) {
      return NextResponse.json({ error: "Missing workshop fields" }, { status: 400 });
    }

    const slug = `${slugify(title)}-${Date.now().toString(36).slice(-4)}`;
    const row = await queryOne<{ id: string }>(
      `INSERT INTO workshops (
         title, slug, description, speaker_name, speaker_role, workshop_date,
         duration_minutes, mode, seat_limit, fee_amount, meeting_link, whatsapp_group_link, created_by
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       RETURNING id`,
      [
        title,
        slug,
        description || title,
        speakerName,
        speakerRole || "Industry Speaker",
        workshopDate,
        Number(durationMinutes || 120),
        mode || "online",
        Number(seatLimit || 100),
        Number(feeAmount || 0),
        meetingLink || "https://meet.grinditup.edu/workshop-live",
        whatsappGroupLink?.trim() || null,
        admin.id,
      ]
    );

    revalidatePublicPages();

    return NextResponse.json({ id: row!.id, message: "Workshop created" }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to create workshop" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireRole(["admin", "staff"]);
    await ensureWorkshopCommunityColumns();
    const body = await req.json();
    const {
      action,
      workshopId,
      registrationId,
      certificateType,
      status,
      whatsappGroupLink,
    } = body;

    if (action === "update_whatsapp" && workshopId) {
      await query(
        `UPDATE workshops SET whatsapp_group_link = $1 WHERE id = $2`,
        [whatsappGroupLink?.trim() || null, workshopId]
      );
      revalidatePublicPages();
      return NextResponse.json({ message: "Workshop WhatsApp group link updated" });
    }

    if (action === "approve_certificate" && registrationId) {
      const cert = await issueWorkshopCertificate({
        registrationId,
        certificateType: certificateType || "participation",
        issuedBy: admin.id,
      });
      await logAudit({
        actorId: admin.id,
        actorRole: admin.role,
        action: "WORKSHOP_CERTIFICATE_ISSUED",
        entityType: "workshop_registration",
        entityId: registrationId,
        details: { certificateCode: cert.certificate_code, certificateType: certificateType || "participation" },
      });
      return NextResponse.json({
        message: `Certificate ${cert.certificate_code} issued & emailed!`,
        certificate: cert,
      });
    }

    if (action === "approve_all_certificates" && workshopId) {
      const pendingRes = await query<{ id: string }>(
        `SELECT id FROM workshop_registrations
         WHERE workshop_id = $1 AND certificate_issued = FALSE`,
        [workshopId]
      );

      let issuedCount = 0;
      for (const row of pendingRes.rows) {
        await issueWorkshopCertificate({
          registrationId: row.id,
          certificateType: certificateType || "participation",
          issuedBy: admin.id,
        });
        issuedCount += 1;
      }

      await query(`UPDATE workshops SET status = 'completed' WHERE id = $1`, [workshopId]);
      revalidatePublicPages();

      await logAudit({
        actorId: admin.id,
        actorRole: admin.role,
        action: "WORKSHOP_COMPLETED_CERTIFICATES_ISSUED",
        entityType: "workshop",
        entityId: workshopId,
        details: { issuedCount, certificateType: certificateType || "participation" },
      });

      return NextResponse.json({
        message: `Issued & emailed ${issuedCount} workshop certificate(s)!`,
        issuedCount,
      });
    }

    if (!workshopId || !status) {
      return NextResponse.json({ error: "workshopId and status are required" }, { status: 400 });
    }
    await query(`UPDATE workshops SET status = $1 WHERE id = $2`, [status, workshopId]);
    revalidatePublicPages();
    return NextResponse.json({ message: "Workshop updated" });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[admin/workshops] PATCH error:", err);
    return NextResponse.json({ error: "Failed to update workshop" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const admin = await requireRole(["admin", "staff"]);
    const workshopId = req.nextUrl.searchParams.get("id");
    if (!workshopId) {
      return NextResponse.json({ error: "Workshop id is required" }, { status: 400 });
    }

    const existing = await queryOne<{ id: string; title: string }>(
      `SELECT id, title FROM workshops WHERE id = $1`,
      [workshopId]
    );
    if (!existing) {
      return NextResponse.json({ error: "Workshop not found" }, { status: 404 });
    }

    await query(`DELETE FROM workshops WHERE id = $1`, [workshopId]);

    await logAudit({
      actorId: admin.id,
      actorRole: admin.role,
      action: "WORKSHOP_DELETED",
      entityType: "workshop",
      entityId: workshopId,
      details: { title: existing.title },
    });

    revalidatePublicPages();

    return NextResponse.json({ message: `Workshop "${existing.title}" deleted` });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[admin/workshops] DELETE error:", err);
    return NextResponse.json({ error: "Failed to delete workshop" }, { status: 500 });
  }
}
