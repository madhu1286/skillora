import { NextRequest, NextResponse } from "next/server";
import PDFDocument from "pdfkit";
import { query } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";
import { retryFailedEmails } from "@/lib/notifications";

export async function GET(req: NextRequest) {
  try {
    await requireRole(["admin"]);
    const format = req.nextUrl.searchParams.get("format") || "csv";
    const type = req.nextUrl.searchParams.get("type") || "payments";

    if (type === "payments") {
      const rows = (
        await query<{
          receipt_number: string;
          student_name: string;
          course_title: string;
          amount: string;
          status: string;
          payment_method: string;
          mode: string;
          created_at: string;
        }>(
          `SELECT p.receipt_number, u.full_name AS student_name, COALESCE(c.title, 'Program') AS course_title,
                  p.amount::text, p.status, COALESCE(p.payment_method, 'upi') AS payment_method, p.mode, p.created_at::text
           FROM payments p
           JOIN users u ON u.id = p.user_id
           LEFT JOIN courses c ON c.id = p.course_id
           ORDER BY p.created_at DESC`
        )
      ).rows;

      if (format === "pdf") {
        const pdfBuf = await new Promise<Buffer>((resolve, reject) => {
          const doc = new PDFDocument({ size: "A4", margin: 40 });
          const chunks: Buffer[] = [];
          doc.on("data", (c) => chunks.push(c));
          doc.on("end", () => resolve(Buffer.concat(chunks)));
          doc.on("error", reject);

          doc.fillColor("#1e1b4b").font("Helvetica-Bold").fontSize(20).text("GRINDIT UP ANALYTICS & PAYMENT REPORT");
          doc.font("Helvetica").fontSize(10).fillColor("#475569").text(`Generated: ${new Date().toISOString()}`);
          doc.moveDown(1);

          rows.forEach((r, idx) => {
            doc
              .fillColor("#0f172a")
              .font("Helvetica-Bold")
              .fontSize(10)
              .text(`${idx + 1}. ${r.receipt_number || "N/A"} — ${r.student_name} (${r.course_title})`);
            doc
              .fillColor("#475569")
              .font("Helvetica")
              .fontSize(9)
              .text(`Amount: INR ${r.amount} | Status: ${r.status} | Method: ${r.payment_method} (${r.mode})`);
            doc.moveDown(0.5);
          });
          doc.end();
        });

        return new NextResponse(new Uint8Array(pdfBuf), {
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename="grindit-up_payments_report.pdf"`,
          },
        });
      }

      const header = "Receipt,Student,Course,Amount_INR,Status,Method,Mode,Date\n";
      const csv =
        header +
        rows
          .map((r) =>
            [
              r.receipt_number,
              `"${r.student_name}"`,
              `"${r.course_title}"`,
              r.amount,
              r.status,
              r.payment_method,
              r.mode,
              r.created_at,
            ].join(",")
          )
          .join("\n");

      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="grindit-up_payments_report.csv"`,
        },
      });
    }

    return NextResponse.json({ error: "Unsupported export type" }, { status: 400 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Export failed" }, { status: 500 });
  }
}

export async function POST() {
  try {
    await requireRole(["admin"]);
    const result = await retryFailedEmails();
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Retry failed" }, { status: 500 });
  }
}
