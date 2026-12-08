import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";
import { createNotification, sendEmail } from "@/lib/notifications";
import {
  checkCourseCertificateEligibility,
  issueCourseCertificate,
} from "@/lib/certificates/generator";
import {
  getModuleWeekWindowStatus,
  resolveModuleWeekNumber,
} from "@/lib/courses/week-schedule";

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(["student", "admin"]);
    const {
      examId,
      courseId,
      answers,
      answerMeta,
      cameraConsent,
      verificationMethod,
      snapshotDataUrl,
      interruptionCount,
      integrityEvents,
    } = await req.json();

    const exam = await queryOne<{
      id: string;
      module_id: string | null;
      title: string;
      pass_percentage: string;
      max_attempts: number;
      camera_required: boolean;
      is_final_exam: boolean;
      scheduled_at: string | null;
      fee_amount: string;
    }>(
      `SELECT e.id, e.module_id, e.title, e.pass_percentage::text, e.max_attempts, e.camera_required,
              e.is_final_exam, e.scheduled_at::text, c.fee_amount::text
       FROM main_examinations e
       JOIN courses c ON c.id = e.course_id
       WHERE e.id = $1 AND e.course_id = $2`,
      [examId, courseId]
    );
    if (!exam) return NextResponse.json({ error: "Examination not found" }, { status: 404 });

    if (user.role !== "admin" && !exam.is_final_exam && exam.module_id) {
      const modInfo = await queryOne<{ week_number: number | null; module_order: number }>(
        `SELECT week_number, module_order FROM course_modules WHERE id = $1`,
        [exam.module_id]
      );
      const enrInfo = await queryOne<{ enrolled_at: string | null }>(
        `SELECT COALESCE(enrolled_at, created_at)::text AS enrolled_at
         FROM enrollments WHERE user_id = $1 AND course_id = $2`,
        [user.id, courseId]
      );
      if (modInfo && enrInfo) {
        const weekNum = resolveModuleWeekNumber(modInfo.week_number, modInfo.module_order);
        const win = getModuleWeekWindowStatus({
          enrolledAt: enrInfo.enrolled_at,
          weekNumber: weekNum,
        });
        if (win.isLocked) {
          return NextResponse.json(
            {
              error:
                win.status === "upcoming"
                  ? `Week ${win.weekNumber} quiz opens on ${new Date(win.opensAt).toLocaleDateString()}.`
                  : `Week ${win.weekNumber} locked 14 days after opening (${new Date(win.closesAt).toLocaleDateString()}).`,
            },
            { status: 403 }
          );
        }
      }
    }

    if (exam.scheduled_at && Date.now() < new Date(exam.scheduled_at).getTime()) {
      return NextResponse.json(
        {
          error: `This test is scheduled for ${new Date(exam.scheduled_at).toLocaleDateString()}. It will unlock on the scheduled date.`,
        },
        { status: 403 }
      );
    }

    const prevAttempts = await queryOne<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM quiz_attempts WHERE user_id = $1 AND exam_id = $2`,
      [user.id, examId]
    );
    const attemptNumber = parseInt(prevAttempts?.cnt || "0", 10) + 1;
    if (attemptNumber > exam.max_attempts) {
      return NextResponse.json(
        { error: `Maximum attempts (${exam.max_attempts}) reached for this exam.` },
        { status: 400 }
      );
    }

    const qRes = await query<{
      id: string;
      question_type: string | null;
      question_text: string;
      options: string[] | string | null;
      correct_option_index: number;
      expected_keywords: string[] | string | null;
      reference_answer: string | null;
      starter_code: string | null;
      explanation: string;
    }>(
      `SELECT id, COALESCE(question_type, 'quiz') AS question_type,
              question_text, options, correct_option_index,
              expected_keywords, reference_answer, starter_code, explanation
       FROM questions WHERE exam_id = $1`,
      [examId]
    );

    const metaList: Array<{
      questionText?: string;
      value?: number | string;
      selectedText?: string;
    }> = Array.isArray(answerMeta) ? answerMeta : [];

    const total = qRes.rows.length;
    let correctCount = 0;
    const graded = qRes.rows.map((q) => {
      const qType = q.question_type || "quiz";
      const parsedOptions: string[] = Array.isArray(q.options)
        ? q.options
        : typeof q.options === "string"
          ? (() => {
              try {
                return JSON.parse(q.options);
              } catch {
                return [];
              }
            })()
          : [];
      const metaMatch = metaList.find(
        (m) =>
          m.questionText &&
          m.questionText.trim().toLowerCase() === q.question_text.trim().toLowerCase()
      );
      const rawAnswer = answers?.[q.id] !== undefined ? answers[q.id] : metaMatch?.value;

      if (qType === "text" || qType === "programming") {
        const studentText = String(rawAnswer ?? "").trim();
        const lower = studentText.toLowerCase();
        const keywords: string[] = Array.isArray(q.expected_keywords)
          ? q.expected_keywords
          : typeof q.expected_keywords === "string"
            ? (() => {
                try {
                  return JSON.parse(q.expected_keywords);
                } catch {
                  return [];
                }
              })()
            : [];

        let isCorrect = false;
        if (studentText.length > 0 && studentText !== (q.starter_code || "").trim()) {
          if (keywords.length > 0) {
            const matched = keywords.filter((kw) =>
              lower.includes(String(kw).trim().toLowerCase())
            ).length;
            const threshold = Math.max(1, Math.ceil(keywords.length * 0.5));
            isCorrect = matched >= threshold;
          } else {
            isCorrect = studentText.length >= 20;
          }
        }
        if (isCorrect) correctCount += 1;
        return {
          questionId: q.id,
          questionText: q.question_text,
          questionType: qType,
          responseText: studentText,
          referenceAnswer: q.reference_answer || q.explanation,
          isCorrect,
          explanation: q.explanation,
        };
      }

      const correctIdx = Number(q.correct_option_index);
      const selected =
        rawAnswer !== undefined && rawAnswer !== null && rawAnswer !== ""
          ? Number(rawAnswer)
          : -1;
      const correctOptionText = parsedOptions[correctIdx] ?? "";
      const selectedByText =
        selected === -1 && metaMatch?.selectedText && correctOptionText
          ? metaMatch.selectedText.trim() === correctOptionText.trim()
          : false;
      const isCorrect =
        (!Number.isNaN(selected) && selected === correctIdx) || selectedByText;
      if (isCorrect) correctCount += 1;
      return {
        questionId: q.id,
        questionText: q.question_text,
        questionType: "quiz",
        selectedIndex: selected,
        selectedText:
          selected >= 0 && parsedOptions[selected] !== undefined
            ? parsedOptions[selected]
            : metaMatch?.selectedText || "No answer selected",
        correctIndex: correctIdx,
        correctText: correctOptionText,
        isCorrect,
        explanation: q.explanation,
      };
    });

    const scorePercent = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    const isPaidCourse = parseFloat(exam.fee_amount || "0") > 0;
    const configuredPass = parseFloat(
      exam.pass_percentage || (isPaidCourse && exam.is_final_exam ? "40" : "75")
    );
    const passBar = Math.max(40, Number.isFinite(configuredPass) ? configuredPass : 40);
    const passed = scorePercent >= passBar;

    const interruptions = Number(interruptionCount || 0);
    const flagged = interruptions >= 3;
    const integrityStatus =
      verificationMethod === "alternative_proctor_code"
        ? "alternative_verified"
        : flagged
        ? "flagged"
        : "clean";

    const attempt = await queryOne<{ id: string }>(
      `INSERT INTO quiz_attempts (
         user_id, exam_id, course_id, attempt_number, score_percent, correct_count,
         total_questions, passed, answers, integrity_status, camera_consent
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11)
       RETURNING id`,
      [
        user.id,
        examId,
        courseId,
        attemptNumber,
        scorePercent,
        correctCount,
        total,
        passed,
        JSON.stringify(graded),
        integrityStatus,
        Boolean(cameraConsent),
      ]
    );

    if (exam.camera_required || cameraConsent || verificationMethod) {
      await query(
        `INSERT INTO camera_verifications (
           user_id, exam_id, course_id, attempt_id, consent_given, verification_method,
           snapshot_url, interruption_count, integrity_events, flagged, flag_reason, review_status
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11, $12)`,
        [
          user.id,
          examId,
          courseId,
          attempt!.id,
          Boolean(cameraConsent),
          verificationMethod === "alternative_proctor_code"
            ? "alternative_proctor_code"
            : "camera",
          snapshotDataUrl ? String(snapshotDataUrl).slice(0, 120000) : null,
          interruptions,
          JSON.stringify(integrityEvents || []),
          flagged,
          flagged
            ? `${interruptions} assessment focus/camera interruptions detected`
            : null,
          flagged ? "pending" : "cleared",
        ]
      );
    }

    if (passed) {
      await query(
        `UPDATE student_profiles SET skill_points = skill_points + 50, updated_at = NOW() WHERE user_id = $1`,
        [user.id]
      );
    }

    await createNotification({
      userId: user.id,
      title: passed ? `Exam Passed (${scorePercent}%)` : `Exam Result: ${scorePercent}%`,
      message: passed
        ? `You passed ${exam.title} with ${scorePercent}% (Required: ${passBar}%).`
        : `You scored ${scorePercent}% on ${exam.title}. Minimum ${passBar}% is required; you can retake.`,
      type: passed ? "success" : "warning",
    });

    await sendEmail({
      to: user.email,
      subject: `Grindit Up Exam Result: ${exam.title} — ${scorePercent}%`,
      templateName: "exam_result",
      html: `<p>Hi ${user.full_name}, you scored <strong>${scorePercent}%</strong> (${correctCount}/${total}) on <strong>${exam.title}</strong>. Status: <strong>${passed ? "PASSED" : `RETAKE REQUIRED (Min ${passBar}%)`}</strong>.</p>`,
    });

    // Check certificate eligibility automatically
    let issuedCertificate = null;
    const eligibility = await checkCourseCertificateEligibility(user.id, courseId);
    if (eligibility.eligible) {
      issuedCertificate = await issueCourseCertificate({
        userId: user.id,
        courseId,
      });
    }

    return NextResponse.json({
      attemptNumber,
      scorePercent,
      correctCount,
      totalQuestions: total,
      passBar,
      passed,
      flagged,
      results: graded,
      eligibility,
      issuedCertificate,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Exam submit error:", err);
    return NextResponse.json({ error: "Exam evaluation failed" }, { status: 500 });
  }
}
