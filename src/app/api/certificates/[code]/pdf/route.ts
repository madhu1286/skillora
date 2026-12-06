import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { queryOne } from "@/lib/db";
import {
  renderCertificatePdfBuffer,
  saveCertificatePdf,
} from "@/lib/certificates/generator";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const safeCode = code.replace(/[^a-zA-Z0-9-]/g, "").toUpperCase();

  const cert = await queryOne<{
    certificate_code: string;
    recipient_name: string;
    certificate_type: string | null;
    program_title: string;
    duration_text: string;
    completion_date: string;
    issue_date: string;
    qr_verify_url: string;
    status: string;
  }>(
    `SELECT certificate_code, recipient_name, COALESCE(certificate_type, 'achievement') AS certificate_type,
            program_title, duration_text, completion_date::text, issue_date::text, qr_verify_url, status
     FROM certificates
     WHERE UPPER(certificate_code) = $1`,
    [safeCode]
  );

  if (!cert) {
    return NextResponse.json({ error: "Certificate not found" }, { status: 404 });
  }

  if (cert.status === "revoked") {
    return NextResponse.json(
      { error: "This certificate has been revoked." },
      { status: 403 }
    );
  }

  const filePath = path.join(
    process.cwd(),
    "storage",
    "certificates",
    `${cert.certificate_code}.pdf`
  );

  let pdfBuffer: Buffer;
  if (fs.existsSync(filePath)) {
    pdfBuffer = fs.readFileSync(filePath);
  } else {
    pdfBuffer = await renderCertificatePdfBuffer({
      certificateCode: cert.certificate_code,
      recipientName: cert.recipient_name,
      programTitle: cert.program_title,
      durationText: cert.duration_text,
      completionDate: cert.completion_date,
      issueDate: cert.issue_date,
      verifyUrl: cert.qr_verify_url,
      certificateType: cert.certificate_type || undefined,
    });
    await saveCertificatePdf(cert.certificate_code, pdfBuffer);
  }

  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${cert.certificate_code}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
