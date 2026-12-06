import { NextRequest, NextResponse } from "next/server";
import PDFDocument from "pdfkit";

export async function GET(req: NextRequest) {
  const topic = req.nextUrl.searchParams.get("topic") || "Grindit Up Study Guide";

  const buffer = await new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 50 });
    const chunks: Buffer[] = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    doc.fillColor("#1e1b4b").font("Helvetica-Bold").fontSize(22).text("GRINDIT UP STUDY GUIDE");
    doc.moveDown(0.3);
    doc.fillColor("#6d28d9").font("Helvetica-Bold").fontSize(16).text(topic);
    doc.moveDown(1);
    doc
      .fillColor("#334155")
      .font("Helvetica")
      .fontSize(12)
      .text(
        `This official Grindit Up learning material summarizes the core concepts, hands-on architecture patterns, and evaluation checklist for ${topic}.`,
        { lineGap: 5 }
      );
    doc.moveDown(1);
    doc.fillColor("#0f172a").font("Helvetica-Bold").fontSize(13).text("Key Objectives & Exam Preparation");
    doc.moveDown(0.5);
    [
      "1. Review module introduction, core concepts, and practical code examples.",
      "2. Complete all 3 practice quiz questions (Easy, Medium, Hard) with explanations.",
      "3. Score at least 75% on the Main Module Examination to unlock full progress.",
      "4. Submit practical assignments for faculty mentor evaluation.",
    ].forEach((line) => {
      doc.fillColor("#334155").font("Helvetica").fontSize(11).text(line, { lineGap: 4 });
    });

    doc.end();
  });

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${topic.replace(/[^a-z0-9]/gi, "_")}_Study_Guide.pdf"`,
    },
  });
}
