import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { query, queryOne } from "@/lib/db";
import { getSupabaseAdminClient } from "@/lib/supabase";
import { getAppUrl } from "@/lib/utils";
import { createNotification, sendEmail } from "@/lib/notifications";
import { computeCourseProgressTracking } from "@/lib/courses/student-tracking";

const CERT_STORAGE_DIR =
  process.env.VERCEL === "1"
    ? path.join(os.tmpdir(), "grindit-up-certificates")
    : path.join(process.cwd(), "storage", "certificates");

export async function generateNextCertificateCode(): Promise<string> {
  const year = new Date().getFullYear();
  const res = await queryOne<{ cnt: string }>(
    `SELECT COUNT(*)::text AS cnt FROM certificates`
  );
  const seq = (parseInt(res?.cnt || "0", 10) + 1).toString().padStart(5, "0");
  return `SKL-${year}-${seq}`;
}

export async function renderCertificatePdfBuffer(params: {
  certificateCode: string;
  recipientName: string;
  programTitle: string;
  durationText: string;
  completionDate: string;
  issueDate: string;
  verifyUrl: string;
  certificateType?: string;
}): Promise<Buffer> {
  const normalizedType = (params.certificateType || "achievement").toLowerCase();
  const certificateHeading =
    normalizedType === "participation"
      ? "CERTIFICATE OF PARTICIPATION"
      : normalizedType === "appreciation"
        ? "CERTIFICATE OF APPRECIATION"
        : normalizedType === "completion"
          ? "CERTIFICATE OF COMPLETION"
          : "CERTIFICATE OF ACHIEVEMENT";
  const certificateBodyLine =
    normalizedType === "participation"
      ? "for active participation and engagement in the workshop"
      : normalizedType === "appreciation"
        ? "in appreciation of valuable contribution and active involvement in"
        : "has successfully completed all modules, assessments, and requirements of";
  const qrDataUrl = await QRCode.toDataURL(params.verifyUrl, {
    width: 140,
    margin: 1,
    color: { dark: "#0f172a", light: "#ffffff" },
  });
  const qrBase64 = qrDataUrl.replace(/^data:image\/png;base64,/, "");
  const qrBuffer = Buffer.from(qrBase64, "base64");

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      layout: "landscape",
      margin: 36,
    });
    const chunks: Buffer[] = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const w = doc.page.width;
    const h = doc.page.height;

    // Background & decorative borders
    doc.rect(0, 0, w, h).fill("#f8fafc");
    doc.rect(20, 20, w - 40, h - 40).lineWidth(3).stroke("#1e1b4b");
    doc.rect(28, 28, w - 56, h - 56).lineWidth(1).stroke("#6d28d9");

    // Top accent bar
    doc.rect(20, 20, w - 40, 14).fill("#1e1b4b");
    doc.rect(20, 34, w - 40, 4).fill("#06b6d4");

    // Header
    const spiralEmblemPath = path.join(process.cwd(), "public", "brand", "logo-circle-arrow-emblem.png");
    const arrowLogoPath = path.join(process.cwd(), "public", "brand", "logo-arrow-hd.png");
    const brandIconPath = path.join(process.cwd(), "public", "brand", "logo-icon.png");
    if (fs.existsSync(spiralEmblemPath)) {
      doc.image(spiralEmblemPath, 54, 48, { width: 40, height: 40 });
      doc
        .fillColor("#1e1b4b")
        .font("Helvetica-Bold")
        .fontSize(26)
        .text("GRiNDiT UP", 102, 54, { continued: true })
        .fillColor("#EB6133")
        .fontSize(13)
        .text("   EDTECH & CAREER ACADEMY", { align: "left" });

      doc
        .fillColor("#475569")
        .font("Helvetica")
        .fontSize(10)
        .text("Learn Skills. Build Careers. Shape Your Future.", 102, 86);
    } else if (fs.existsSync(arrowLogoPath)) {
      doc.image(arrowLogoPath, 54, 48, { width: 136 });
      doc
        .fillColor("#F1593A")
        .font("Helvetica-Bold")
        .fontSize(12)
        .text("EDTECH & CAREER ACADEMY", 198, 66, { align: "left" });
      doc
        .fillColor("#475569")
        .font("Helvetica")
        .fontSize(10)
        .text("Learn Skills. Build Careers. Shape Your Future.", 56, 94);
    } else {
      const hasBrandIcon = fs.existsSync(brandIconPath);
      if (hasBrandIcon) {
        doc.image(brandIconPath, 56, 54, { width: 32, height: 32 });
      }
      const headerTextX = hasBrandIcon ? 96 : 56;
      doc
        .fillColor("#1e1b4b")
        .font("Helvetica-Bold")
        .fontSize(26)
        .text("GRINDIT UP", headerTextX, 56, { continued: true })
        .fillColor("#F1593A")
        .fontSize(13)
        .text("   EDTECH & CAREER ACADEMY", { align: "left" });

      doc
        .fillColor("#475569")
        .font("Helvetica")
        .fontSize(10)
        .text("Learn Skills. Build Careers. Shape Your Future.", headerTextX, 86);
    }

    doc
      .fillColor("#0f172a")
      .font("Helvetica-Bold")
      .fontSize(11)
      .text(`Certificate ID: ${params.certificateCode}`, w - 260, 62, {
        width: 204,
        align: "right",
      });

    // Main title
    doc
      .fillColor("#6d28d9")
      .font("Helvetica-Bold")
      .fontSize(14)
      .text(certificateHeading, 0, 130, { align: "center" });

    doc
      .fillColor("#334155")
      .font("Helvetica")
      .fontSize(13)
      .text("This is to certify that", 0, 165, { align: "center" });

    doc
      .fillColor("#0f172a")
      .font("Helvetica-Bold")
      .fontSize(34)
      .text(params.recipientName, 60, 195, { align: "center", width: w - 120 });

    doc
      .moveTo(w / 2 - 170, 240)
      .lineTo(w / 2 + 170, 240)
      .lineWidth(1.5)
      .stroke("#06b6d4");

    doc
      .fillColor("#334155")
      .font("Helvetica")
      .fontSize(13)
      .text(certificateBodyLine, 60, 258, {
        align: "center",
        width: w - 120,
      });

    doc
      .fillColor("#1e1b4b")
      .font("Helvetica-Bold")
      .fontSize(22)
      .text(params.programTitle, 60, 286, { align: "center", width: w - 120 });

    doc
      .fillColor("#475569")
      .font("Helvetica")
      .fontSize(12)
      .text(
        `Duration: ${params.durationText}   |   Completion Date: ${params.completionDate}   |   Issue Date: ${params.issueDate}`,
        60,
        326,
        { align: "center", width: w - 120 }
      );

    // Signatures
    const sigY = h - 135;
    doc.moveTo(80, sigY).lineTo(250, sigY).lineWidth(1).stroke("#64748b");
    doc
      .fillColor("#0f172a")
      .font("Helvetica-Bold")
      .fontSize(11)
      .text("Dr. Ananya Rao", 80, sigY + 8, { width: 170, align: "center" });
    doc
      .fillColor("#475569")
      .font("Helvetica")
      .fontSize(9)
      .text("Academic Director, Grindit Up", 80, sigY + 24, { width: 170, align: "center" });

    doc.moveTo(300, sigY).lineTo(470, sigY).lineWidth(1).stroke("#64748b");
    doc
      .fillColor("#0f172a")
      .font("Helvetica-Bold")
      .fontSize(11)
      .text("Arjun Mehta", 300, sigY + 8, { width: 170, align: "center" });
    doc
      .fillColor("#475569")
      .font("Helvetica")
      .fontSize(9)
      .text("Founder & CEO, Grindit Up", 300, sigY + 24, { width: 170, align: "center" });

    // QR Code Block
    doc.image(qrBuffer, w - 165, h - 175, { width: 95, height: 95 });
    doc
      .fillColor("#475569")
      .font("Helvetica")
      .fontSize(8)
      .text("Scan to Verify Authenticity", w - 185, h - 75, {
        width: 135,
        align: "center",
      });
    doc
      .fillColor("#1e1b4b")
      .font("Helvetica-Bold")
      .fontSize(8)
      .text(params.verifyUrl, w - 260, h - 62, {
        width: 210,
        align: "right",
      });

    doc.end();
  });
}

export async function saveCertificatePdf(
  certificateCode: string,
  buffer: Buffer
): Promise<string> {
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      const bucket = "grindit-up-media";
      const { data: buckets } = await supabase.storage.listBuckets();
      if (!buckets?.some((b) => b.name === bucket)) {
        await supabase.storage.createBucket(bucket, { public: true });
      }
      await supabase.storage
        .from(bucket)
        .upload(`certificates/${certificateCode}.pdf`, buffer, {
          contentType: "application/pdf",
          upsert: true,
        });
    } catch {
      // Non-blocking; /api/certificates/[code]/pdf also regenerates on demand
    }
  }

  try {
    fs.mkdirSync(CERT_STORAGE_DIR, { recursive: true });
    const filePath = path.join(CERT_STORAGE_DIR, `${certificateCode}.pdf`);
    fs.writeFileSync(filePath, buffer);
  } catch {
    // Read-only filesystem fallback: PDF route renders dynamically from DB
  }
  return `/api/certificates/${certificateCode}/pdf`;
}

export interface EligibilityResult {
  eligible: boolean;
  reasons: string[];
  details: {
    isFreeCourse?: boolean;
    isPaidLiveCourse?: boolean;
    requiredExamPassPercent?: number;
    scheduledTestDate?: string | null;
    modulesCompleted?: number;
    totalModules?: number;
    requiredModules?: number;
    lessonsCompleted: number;
    totalLessons: number;
    examsPassed: number;
    totalExams: number;
    assignmentsApproved: number;
    totalAssignments: number;
    moduleAssignmentsAttempted: number;
    totalModuleAssignments: number;
    requiredModuleAssignments: number;
    finalAssignmentsCompleted: number;
    totalFinalAssignments: number;
    cameraVerified: boolean;
  };
}

export async function checkCourseCertificateEligibility(
  userId: string,
  courseId: string
): Promise<EligibilityResult> {
  const enrollment = await queryOne<{ status: string }>(
    `SELECT status FROM enrollments WHERE user_id = $1 AND course_id = $2`,
    [userId, courseId]
  );

  const reasons: string[] = [];
  if (!enrollment || !["active", "completed"].includes(enrollment.status)) {
    reasons.push("Active enrollment in this course is required.");
  }

  const courseRow = await queryOne<{
    fee_amount: string;
    camera_verification_required: boolean;
  }>(
    `SELECT fee_amount::text, camera_verification_required FROM courses WHERE id = $1`,
    [courseId]
  );
  const isFreeCourse = parseFloat(courseRow?.fee_amount || "0") <= 0;

  const [lessonStats, examStats, assignStats, liveClassRes, finalExamInfo, tracking] = await Promise.all([
    queryOne<{ total: string; done: string }>(
      `SELECT
         COUNT(l.id)::text AS total,
         COUNT(CASE WHEN lp.completed = TRUE THEN 1 END)::text AS done
       FROM course_modules m
       JOIN lessons l ON l.module_id = m.id
       LEFT JOIN lesson_progress lp ON lp.lesson_id = l.id AND lp.user_id = $1
       WHERE m.course_id = $2`,
      [userId, courseId]
    ),
    queryOne<{ total: string; passed: string; min_pct: string | null }>(
      `SELECT
         COUNT(e.id)::text AS total,
         COUNT(DISTINCT CASE WHEN qa.passed = TRUE THEN e.id END)::text AS passed,
         MIN(e.pass_percentage)::text AS min_pct
       FROM main_examinations e
       LEFT JOIN quiz_attempts qa ON qa.exam_id = e.id AND qa.user_id = $1 AND qa.passed = TRUE
       WHERE e.course_id = $2`,
      [userId, courseId]
    ),
    queryOne<{
      total: string;
      approved: string;
      total_module: string;
      attempted_module: string;
      total_final: string;
      completed_final: string;
    }>(
      `SELECT
         COUNT(a.id)::text AS total,
         COUNT(CASE WHEN s.status = 'approved' THEN 1 END)::text AS approved,
         COUNT(CASE WHEN a.module_id IS NOT NULL THEN 1 END)::text AS total_module,
         COUNT(CASE WHEN a.module_id IS NOT NULL AND s.id IS NOT NULL AND s.status <> 'rejected' THEN 1 END)::text AS attempted_module,
         COUNT(CASE WHEN a.module_id IS NULL THEN 1 END)::text AS total_final,
         COUNT(CASE WHEN a.module_id IS NULL AND s.id IS NOT NULL AND s.status <> 'rejected' THEN 1 END)::text AS completed_final
       FROM assignments a
       LEFT JOIN assignment_submissions s ON s.assignment_id = a.id AND s.student_id = $1
       WHERE a.course_id = $2`,
      [userId, courseId]
    ),
    queryOne<{ cnt: number }>(
      `SELECT COUNT(*)::int AS cnt FROM course_live_classes WHERE course_id = $1`,
      [courseId]
    ),
    queryOne<{
      id: string;
      title: string;
      pass_percentage: string;
      scheduled_at: string | null;
      passed: boolean;
    }>(
      `SELECT e.id, e.title, e.pass_percentage::text, e.scheduled_at::text,
              EXISTS(
                SELECT 1 FROM quiz_attempts qa
                WHERE qa.exam_id = e.id AND qa.user_id = $1 AND qa.passed = TRUE
              ) AS passed
       FROM main_examinations e
       WHERE e.course_id = $2 AND e.is_final_exam = TRUE
       ORDER BY e.created_at DESC LIMIT 1`,
      [userId, courseId]
    ),
    computeCourseProgressTracking({
      enrollments: [{ studentId: userId, courseId }],
    }),
  ]);

  const totalLessons = parseInt(lessonStats?.total || "0", 10);
  const lessonsCompleted = parseInt(lessonStats?.done || "0", 10);
  const totalExams = parseInt(examStats?.total || "0", 10);
  const examsPassed = parseInt(examStats?.passed || "0", 10);
  const minExamPct = examStats?.min_pct ? Math.round(parseFloat(examStats.min_pct)) : 75;
  const totalAssignments = parseInt(assignStats?.total || "0", 10);
  const assignmentsApproved = parseInt(assignStats?.approved || "0", 10);
  const totalModuleAssignments = parseInt(assignStats?.total_module || "0", 10);
  const moduleAssignmentsAttempted = parseInt(assignStats?.attempted_module || "0", 10);
  const requiredModuleAssignments = totalModuleAssignments;
  const totalFinalAssignments = parseInt(assignStats?.total_final || "0", 10);
  const finalAssignmentsCompleted = parseInt(assignStats?.completed_final || "0", 10);

  const track = tracking.byEnrollmentKey.get(`${userId}:${courseId}`);
  const modulesCompleted = track?.modules_completed ?? 0;
  const totalModules = track?.total_modules ?? 0;
  const requiredModules = isFreeCourse
    ? totalModules > 0
      ? Math.ceil(totalModules * 0.8)
      : 0
    : totalModules;

  const isPaidLiveCourse =
    !isFreeCourse &&
    ((liveClassRes?.cnt ?? 0) > 0 ||
      (finalExamInfo ? Math.round(parseFloat(finalExamInfo.pass_percentage || "40")) <= 40 : false));

  const requiredExamPassPercent = finalExamInfo
    ? Math.round(parseFloat(finalExamInfo.pass_percentage || (isPaidLiveCourse ? "40" : "75")))
    : isPaidLiveCourse
      ? 40
      : minExamPct;

  let cameraVerified = true;

  if (isFreeCourse) {
    // Free courses require completing at least 80% of course modules to unlock certificate
    if (totalModules > 0) {
      if (modulesCompleted < requiredModules) {
        reasons.push(
          `Complete at least 80% of modules to unlock your free course certificate (${modulesCompleted}/${totalModules} modules completed; ${requiredModules} required).`
        );
      }
    } else if (totalLessons > 0) {
      const requiredLessons = Math.ceil(totalLessons * 0.8);
      if (lessonsCompleted < requiredLessons) {
        reasons.push(
          `Complete at least 80% of lessons to unlock your certificate (${lessonsCompleted}/${totalLessons} done; ${requiredLessons} required).`
        );
      }
    }
  } else if (isPaidLiveCourse) {
    // Paid live-session courses complete when the scheduled final test is passed (>= 40% minimum)
    if (finalExamInfo) {
      if (!finalExamInfo.passed) {
        const schedText = finalExamInfo.scheduled_at
          ? ` (Scheduled: ${new Date(finalExamInfo.scheduled_at).toLocaleDateString()})`
          : "";
        reasons.push(
          `Pass the Final Test "${finalExamInfo.title}" with at least ${requiredExamPassPercent}% marks to complete this paid course${schedText}.`
        );
      }
    } else if (totalExams > 0 && examsPassed < totalExams) {
      reasons.push(
        `Pass the course test (>= ${requiredExamPassPercent}% marks required: ${examsPassed}/${totalExams} passed).`
      );
    } else if (totalLessons > 0 && lessonsCompleted < totalLessons) {
      reasons.push(`Complete the live/recorded sessions (${lessonsCompleted}/${totalLessons} done).`);
    } else if (totalExams === 0 && totalLessons === 0) {
      reasons.push("Final course test has not been scheduled yet by faculty.");
    }
  } else {
    if (totalLessons > 0 && lessonsCompleted < totalLessons) {
      reasons.push(`Complete all lessons (${lessonsCompleted}/${totalLessons} done).`);
    }

    if (totalExams > 0 && examsPassed < totalExams) {
      reasons.push(
        `Pass all module quizzes and final assignment quiz (>= ${requiredExamPassPercent}% marks required: ${examsPassed}/${totalExams} passed).`
      );
    }

    if (totalModuleAssignments > 0 && moduleAssignmentsAttempted < totalModuleAssignments) {
      reasons.push(
        `Write the written practice assignment after completing each module (${moduleAssignmentsAttempted}/${totalModuleAssignments} submitted; no minimum marks required).`
      );
    }

    if (totalFinalAssignments > 0 && finalAssignmentsCompleted < totalFinalAssignments) {
      reasons.push(
        `Complete the final assignment (${finalAssignmentsCompleted}/${totalFinalAssignments} submitted).`
      );
    }

    if (courseRow?.camera_verification_required) {
      const camRow = await queryOne<{ id: string }>(
        `SELECT id FROM camera_verifications
         WHERE user_id = $1 AND course_id = $2 AND (flagged = FALSE OR review_status = 'cleared')
         LIMIT 1`,
        [userId, courseId]
      );
      if (!camRow) {
        cameraVerified = false;
        reasons.push(
          "Complete camera or alternative proctor verification on the final examination."
        );
      }
    }
  }

  return {
    eligible: reasons.length === 0,
    reasons,
    details: {
      isFreeCourse,
      isPaidLiveCourse,
      requiredExamPassPercent,
      scheduledTestDate: finalExamInfo?.scheduled_at ?? null,
      modulesCompleted,
      totalModules,
      requiredModules,
      lessonsCompleted,
      totalLessons,
      examsPassed,
      totalExams,
      assignmentsApproved,
      totalAssignments,
      moduleAssignmentsAttempted,
      totalModuleAssignments,
      requiredModuleAssignments,
      finalAssignmentsCompleted,
      totalFinalAssignments,
      cameraVerified,
    },
  };
}

export async function issueCourseCertificate(params: {
  userId: string;
  courseId: string;
  issuedBy?: string | null;
  forcePendingApproval?: boolean;
}) {
  const existing = await queryOne<{
    id: string;
    certificate_code: string;
    status: string;
    pdf_url: string;
    qr_verify_url: string;
  }>(
    `SELECT id, certificate_code, status, pdf_url, qr_verify_url
     FROM certificates
     WHERE user_id = $1 AND course_id = $2 AND status <> 'revoked'
     LIMIT 1`,
    [params.userId, params.courseId]
  );
  if (existing) return existing;

  const user = await queryOne<{ full_name: string; email: string }>(
    `SELECT full_name, email FROM users WHERE id = $1`,
    [params.userId]
  );
  const course = await queryOne<{
    title: string;
    duration: string;
    requires_admin_cert_approval: boolean;
  }>(
    `SELECT title, duration, requires_admin_cert_approval FROM courses WHERE id = $1`,
    [params.courseId]
  );

  if (!user || !course) throw new Error("User or course not found");

  const certificateCode = await generateNextCertificateCode();
  const verifyUrl = `${getAppUrl()}/verify/${certificateCode}`;
  const today = new Date().toISOString().slice(0, 10);

  const pdfBuffer = await renderCertificatePdfBuffer({
    certificateCode,
    recipientName: user.full_name,
    programTitle: course.title,
    durationText: course.duration,
    completionDate: today,
    issueDate: today,
    verifyUrl,
  });

  const pdfUrl = await saveCertificatePdf(certificateCode, pdfBuffer);
  const status =
    params.forcePendingApproval || course.requires_admin_cert_approval
      ? "pending_approval"
      : "valid";

  const inserted = await queryOne<{
    id: string;
    certificate_code: string;
    status: string;
    pdf_url: string;
    qr_verify_url: string;
  }>(
    `INSERT INTO certificates (
       certificate_code, user_id, course_id, recipient_name, recipient_email, certificate_type, program_title,
       duration_text, completion_date, issue_date, pdf_url, qr_verify_url, status, issued_by
     )
     VALUES ($1, $2, $3, $4, $5, 'achievement', $6, $7, $8, $9, $10, $11, $12, $13)
     RETURNING id, certificate_code, status, pdf_url, qr_verify_url`,
    [
      certificateCode,
      params.userId,
      params.courseId,
      user.full_name,
      user.email,
      course.title,
      course.duration,
      today,
      today,
      pdfUrl,
      verifyUrl,
      status,
      params.issuedBy ?? null,
    ]
  );

  await query(
    `UPDATE enrollments SET status = 'completed', progress_percent = 100, completed_at = NOW(), updated_at = NOW()
     WHERE user_id = $1 AND course_id = $2`,
    [params.userId, params.courseId]
  );

  await createNotification({
    userId: params.userId,
    title:
      status === "valid"
        ? "Certificate Issued!"
        : "Certificate Pending Admin Approval",
    message:
      status === "valid"
        ? `Congratulations! Your certificate ${certificateCode} for ${course.title} is ready.`
        : `You completed ${course.title}. Certificate ${certificateCode} is awaiting admin approval.`,
    type: "certificate",
    linkUrl: `/student`,
  });

  if (status === "valid") {
    await sendEmail({
      to: user.email,
      subject: `Congratulations! Your Grindit Up Certificate (${certificateCode})`,
      templateName: "certificate_issued",
      html: `
        <h2>Congratulations, ${user.full_name}!</h2>
        <p>You have successfully completed <strong>${course.title}</strong> on Grindit Up.</p>
        <p><strong>Certificate ID:</strong> ${certificateCode}</p>
        <p>Verify your certificate anytime at: <a href="${verifyUrl}">${verifyUrl}</a></p>
        <p>Your verified PDF certificate is attached to this email.</p>
      `,
      attachments: [
        {
          filename: `${certificateCode}.pdf`,
          content: pdfBuffer,
          contentType: "application/pdf",
        },
      ],
      payload: { certificateCode, courseTitle: course.title },
    });
  }

  return inserted!;
}

/**
 * Issues and emails a Participation / Appreciation / Completion certificate for an approved workshop registration.
 */
export async function issueWorkshopCertificate(params: {
  registrationId: string;
  certificateType?: "participation" | "appreciation" | "completion";
  issuedBy?: string | null;
}) {
  const reg = await queryOne<{
    id: string;
    workshop_id: string;
    user_id: string | null;
    participant_name: string | null;
    participant_email: string | null;
    certificate_issued: boolean;
    certificate_code: string | null;
    workshop_title: string;
    duration_minutes: number;
    workshop_date: string;
    account_name: string | null;
    account_email: string | null;
  }>(
    `SELECT wr.id, wr.workshop_id, wr.user_id, wr.participant_name, wr.participant_email,
            wr.certificate_issued, wr.certificate_code,
            w.title AS workshop_title, w.duration_minutes, w.workshop_date::text,
            u.full_name AS account_name, u.email AS account_email
     FROM workshop_registrations wr
     JOIN workshops w ON w.id = wr.workshop_id
     LEFT JOIN users u ON u.id = wr.user_id
     WHERE wr.id = $1`,
    [params.registrationId]
  );

  if (!reg) throw new Error("Workshop registration not found");

  const recipientName = (reg.participant_name || reg.account_name || "Participant").trim();
  const recipientEmail = (reg.participant_email || reg.account_email || "").trim().toLowerCase();
  if (!recipientEmail) {
    throw new Error("Participant email is missing on this workshop registration");
  }

  if (reg.certificate_issued && reg.certificate_code) {
    const existing = await queryOne<{
      id: string;
      certificate_code: string;
      status: string;
      pdf_url: string;
      qr_verify_url: string;
    }>(
      `SELECT id, certificate_code, status, pdf_url, qr_verify_url
       FROM certificates WHERE certificate_code = $1 LIMIT 1`,
      [reg.certificate_code]
    );
    if (existing) return existing;
  }

  const certType = params.certificateType || "participation";
  const certificateCode = await generateNextCertificateCode();
  const verifyUrl = `${getAppUrl()}/verify/${certificateCode}`;
  const today = new Date().toISOString().slice(0, 10);
  const workshopDateOnly = String(reg.workshop_date).slice(0, 10) || today;
  const durationText = `${reg.duration_minutes || 120} mins Workshop`;

  const pdfBuffer = await renderCertificatePdfBuffer({
    certificateCode,
    recipientName,
    programTitle: reg.workshop_title,
    durationText,
    completionDate: workshopDateOnly,
    issueDate: today,
    verifyUrl,
    certificateType: certType,
  });

  const pdfUrl = await saveCertificatePdf(certificateCode, pdfBuffer);
  const inserted = await queryOne<{
    id: string;
    certificate_code: string;
    status: string;
    pdf_url: string;
    qr_verify_url: string;
  }>(
    `INSERT INTO certificates (
       certificate_code, user_id, workshop_id, recipient_name, recipient_email,
       certificate_type, program_title, duration_text, completion_date, issue_date,
       pdf_url, qr_verify_url, status, issued_by
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'valid', $13)
     RETURNING id, certificate_code, status, pdf_url, qr_verify_url`,
    [
      certificateCode,
      reg.user_id,
      reg.workshop_id,
      recipientName,
      recipientEmail,
      certType,
      reg.workshop_title,
      durationText,
      workshopDateOnly,
      today,
      pdfUrl,
      verifyUrl,
      params.issuedBy ?? null,
    ]
  );

  await query(
    `UPDATE workshop_registrations
     SET attendance_status = 'attended',
         certificate_issued = TRUE,
         certificate_type = $1,
         certificate_code = $2
     WHERE id = $3`,
    [certType, certificateCode, reg.id]
  );

  const label =
    certType === "appreciation"
      ? "Certificate of Appreciation"
      : certType === "completion"
        ? "Certificate of Completion"
        : "Certificate of Participation";

  await sendEmail({
    to: recipientEmail,
    subject: `Your Grindit Up ${label}: ${reg.workshop_title} (${certificateCode})`,
    templateName: "workshop_certificate_issued",
    text: `Congratulations ${recipientName}! Your ${label} (${certificateCode}) for ${reg.workshop_title} has been approved and attached. Verify at ${verifyUrl}`,
    html: `
      <h2>Congratulations, ${recipientName}!</h2>
      <p>Your <strong>${label}</strong> for attending <strong>${reg.workshop_title}</strong> has been approved and issued by Grindit Up.</p>
      <p><strong>Certificate ID:</strong> ${certificateCode}</p>
      <p>Verify anytime: <a href="${verifyUrl}">${verifyUrl}</a></p>
      <p>Your verified PDF certificate is attached to this email.</p>
    `,
    attachments: [
      {
        filename: `${certificateCode}.pdf`,
        content: pdfBuffer,
        contentType: "application/pdf",
      },
    ],
    payload: { certificateCode, workshopTitle: reg.workshop_title, certificateType: certType },
  });

  if (reg.user_id) {
    await createNotification({
      userId: reg.user_id,
      title: `${label} Issued!`,
      message: `Your certificate ${certificateCode} for workshop "${reg.workshop_title}" has been sent to your email.`,
      type: "certificate",
      linkUrl: `/verify/${certificateCode}`,
    });
  }

  return inserted!;
}

/**
 * Issues and emails a Participation / Appreciation / Completion certificate for a college workshop registration.
 */
export async function issueCollegeWorkshopCertificate(params: {
  registrationId: string;
  certificateType?: "participation" | "appreciation" | "completion";
  issuedBy?: string | null;
}) {
  const reg = await queryOne<{
    id: string;
    workshop_id: string;
    student_name: string;
    student_email: string;
    college_name: string;
    branch: string;
    certificate_issued: boolean;
    certificate_code: string | null;
    workshop_title: string;
    workshop_date: string;
    days_count: number;
    days_label: string | null;
  }>(
    `SELECT r.id, r.workshop_id, r.student_name, r.student_email, r.college_name, r.branch,
            r.certificate_issued, r.certificate_code,
            w.title AS workshop_title, w.workshop_date::text, w.days_count, w.days_label
     FROM college_workshop_registrations r
     JOIN college_workshops w ON w.id = r.workshop_id
     WHERE r.id = $1`,
    [params.registrationId]
  );

  if (!reg) throw new Error("College workshop registration not found");

  const recipientName = reg.student_name.trim();
  const recipientEmail = reg.student_email.trim().toLowerCase();

  if (reg.certificate_issued && reg.certificate_code) {
    const existing = await queryOne<{
      id: string;
      certificate_code: string;
      status: string;
      pdf_url: string;
      qr_verify_url: string;
    }>(
      `SELECT id, certificate_code, status, pdf_url, qr_verify_url
       FROM certificates WHERE certificate_code = $1 LIMIT 1`,
      [reg.certificate_code]
    );
    if (existing) return existing;
  }

  const certType = params.certificateType || "participation";
  const certificateCode = await generateNextCertificateCode();
  const verifyUrl = `${getAppUrl()}/verify/${certificateCode}`;
  const today = new Date().toISOString().slice(0, 10);
  const workshopDateOnly = String(reg.workshop_date).slice(0, 10) || today;
  const daysText =
    reg.days_label?.trim() ||
    `${reg.days_count || 1} ${Number(reg.days_count || 1) === 1 ? "Day" : "Days"}`;
  const durationText = `${daysText} College Workshop (${reg.branch} — ${reg.college_name})`;

  const pdfBuffer = await renderCertificatePdfBuffer({
    certificateCode,
    recipientName,
    programTitle: reg.workshop_title,
    durationText,
    completionDate: workshopDateOnly,
    issueDate: today,
    verifyUrl,
    certificateType: certType,
  });

  const pdfUrl = await saveCertificatePdf(certificateCode, pdfBuffer);
  const linkedUser = await queryOne<{ id: string }>(
    `SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1`,
    [recipientEmail]
  );

  const inserted = await queryOne<{
    id: string;
    certificate_code: string;
    status: string;
    pdf_url: string;
    qr_verify_url: string;
  }>(
    `INSERT INTO certificates (
       certificate_code, user_id, college_workshop_id, recipient_name, recipient_email,
       certificate_type, program_title, duration_text, completion_date, issue_date,
       pdf_url, qr_verify_url, status, issued_by
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'valid', $13)
     RETURNING id, certificate_code, status, pdf_url, qr_verify_url`,
    [
      certificateCode,
      linkedUser?.id ?? null,
      reg.workshop_id,
      recipientName,
      recipientEmail,
      certType,
      reg.workshop_title,
      durationText,
      workshopDateOnly,
      today,
      pdfUrl,
      verifyUrl,
      params.issuedBy ?? null,
    ]
  );

  await query(
    `UPDATE college_workshop_registrations
     SET certificate_issued = TRUE,
         certificate_type = $1,
         certificate_code = $2
     WHERE id = $3`,
    [certType, certificateCode, reg.id]
  );

  const label =
    certType === "appreciation"
      ? "Certificate of Appreciation"
      : certType === "completion"
        ? "Certificate of Completion"
        : "Certificate of Participation";

  await sendEmail({
    to: recipientEmail,
    subject: `Your Grindit Up ${label}: ${reg.workshop_title} (${certificateCode})`,
    templateName: "college_workshop_certificate_issued",
    text: `Congratulations ${recipientName}! Your ${label} (${certificateCode}) for ${reg.workshop_title} (${reg.college_name}, ${reg.branch}) has been attached. Verify at ${verifyUrl}`,
    html: `
      <h2>Congratulations, ${recipientName}!</h2>
      <p>Your <strong>${label}</strong> for the <strong>${daysText}</strong> college workshop <strong>${reg.workshop_title}</strong> (${reg.branch}, ${reg.college_name}) has been issued by Grindit Up.</p>
      <p><strong>Certificate ID:</strong> ${certificateCode}</p>
      <p>Verify anytime: <a href="${verifyUrl}">${verifyUrl}</a></p>
      <p>Your verified PDF certificate is attached to this email.</p>
    `,
    attachments: [
      {
        filename: `${certificateCode}.pdf`,
        content: pdfBuffer,
        contentType: "application/pdf",
      },
    ],
    payload: {
      certificateCode,
      workshopTitle: reg.workshop_title,
      collegeName: reg.college_name,
      branch: reg.branch,
      certificateType: certType,
    },
  });

  if (linkedUser?.id) {
    await createNotification({
      userId: linkedUser.id,
      title: `${label} Issued!`,
      message: `Your certificate ${certificateCode} for college workshop "${reg.workshop_title}" has been sent to ${recipientEmail}.`,
      type: "certificate",
      linkUrl: `/verify/${certificateCode}`,
    });
  }

  return inserted!;
}
