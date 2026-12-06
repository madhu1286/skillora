import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const normalized = code.trim().toUpperCase();

  const cert = await queryOne<{
    id: string;
    certificate_code: string;
    recipient_name: string;
    program_title: string;
    duration_text: string;
    completion_date: string;
    issue_date: string;
    status: "pending_approval" | "valid" | "revoked";
    revoke_reason: string | null;
    pdf_url: string | null;
  }>(
    `SELECT id, certificate_code, recipient_name, program_title, duration_text,
            completion_date::text, issue_date::text, status, revoke_reason, pdf_url
     FROM certificates
     WHERE UPPER(certificate_code) = $1`,
    [normalized]
  );

  const ip = req.headers.get("x-forwarded-for") || "local";

  if (!cert) {
    await query(
      `INSERT INTO certificate_verification_logs (certificate_code, verifier_ip, result)
       VALUES ($1, $2, 'not_found')`,
      [normalized, ip]
    );
    return NextResponse.json(
      { valid: false, status: "invalid", message: "Certificate ID not found in Grindit Up registry." },
      { status: 404 }
    );
  }

  await query(
    `INSERT INTO certificate_verification_logs (certificate_id, certificate_code, verifier_ip, result)
     VALUES ($1, $2, $3, $4)`,
    [cert.id, cert.certificate_code, ip, cert.status === "valid" ? "valid" : "revoked"]
  );

  // Never expose private student email, phone, roll number, or address publicly
  return NextResponse.json({
    valid: cert.status === "valid",
    status: cert.status,
    certificate: {
      certificateCode: cert.certificate_code,
      studentName: cert.recipient_name,
      courseName: cert.program_title,
      duration: cert.duration_text,
      issueDate: cert.issue_date,
      completionDate: cert.completion_date,
      organization: "Grindit Up EdTech Pvt. Ltd.",
      revokeReason: cert.status === "revoked" ? cert.revoke_reason : null,
    },
  });
}
