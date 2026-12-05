import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit";
import { createNotification, sendEmail } from "@/lib/notifications";
import { issueCourseCertificate } from "@/lib/certificates/generator";

export async function POST(req: NextRequest) {
  try {
    const admin = await requireRole(["admin"]);
    const body = await req.json();
    const { action, certificateId, reason, userId, courseId } = body;

    if (action === "approve" && certificateId) {
      const cert = await queryOne<{
        id: string;
        user_id: string;
        certificate_code: string;
        program_title: string;
        qr_verify_url: string;
        email: string;
        full_name: string;
      }>(
        `SELECT c.id, c.user_id, c.certificate_code, c.program_title, c.qr_verify_url, u.email, u.full_name
         FROM certificates c JOIN users u ON u.id = c.user_id
         WHERE c.id = $1`,
        [certificateId]
      );
      if (!cert) return NextResponse.json({ error: "Not found" }, { status: 404 });

      await query(
        `UPDATE certificates SET status = 'valid', issued_by = $1, updated_at = NOW() WHERE id = $2`,
        [admin.id, certificateId]
      );
      await createNotification({
        userId: cert.user_id,
        title: "Certificate Approved!",
        message: `Certificate ${cert.certificate_code} for ${cert.program_title} is now verified and active.`,
        type: "success",
      });
      await sendEmail({
        to: cert.email,
        subject: `Certificate Approved: ${cert.certificate_code}`,
        templateName: "certificate_approved",
        html: `<p>Hi ${cert.full_name}, your certificate <strong>${cert.certificate_code}</strong> is now live at <a href="${cert.qr_verify_url}">${cert.qr_verify_url}</a>.</p>`,
      });
      await logAudit({
        actorId: admin.id,
        actorRole: admin.role,
        action: "CERTIFICATE_APPROVED",
        entityType: "certificate",
        entityId: cert.certificate_code,
      });
      return NextResponse.json({ message: "Certificate approved" });
    }

    if (action === "revoke" && certificateId) {
      const cert = await queryOne<{ user_id: string; certificate_code: string }>(
        `SELECT user_id, certificate_code FROM certificates WHERE id = $1`,
        [certificateId]
      );
      if (!cert) return NextResponse.json({ error: "Not found" }, { status: 404 });

      await query(
        `UPDATE certificates SET status = 'revoked', revoked_by = $1, revoke_reason = $2, updated_at = NOW() WHERE id = $3`,
        [admin.id, reason || "Revoked by Administrator", certificateId]
      );
      await createNotification({
        userId: cert.user_id,
        title: "Certificate Revoked",
        message: `Certificate ${cert.certificate_code} has been revoked. Reason: ${reason || "Admin action"}.`,
        type: "error",
      });
      await logAudit({
        actorId: admin.id,
        actorRole: admin.role,
        action: "CERTIFICATE_REVOKED",
        entityType: "certificate",
        entityId: cert.certificate_code,
        details: { reason },
      });
      return NextResponse.json({ message: "Certificate revoked" });
    }

    if (action === "issue" && userId && courseId) {
      const issued = await issueCourseCertificate({
        userId,
        courseId,
        issuedBy: admin.id,
      });
      await logAudit({
        actorId: admin.id,
        actorRole: admin.role,
        action: "CERTIFICATE_ISSUED",
        entityType: "certificate",
        entityId: issued.certificate_code,
      });
      return NextResponse.json({ certificate: issued, message: "Certificate issued" });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Certificate action failed" }, { status: 500 });
  }
}
