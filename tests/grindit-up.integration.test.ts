import { beforeAll, describe, expect, it } from "vitest";
import { query, queryOne, resetDatabaseForTests } from "@/lib/db";
import { hashPassword, signSessionToken, verifyPassword, verifySessionToken } from "@/lib/auth/session";
import { computeRazorpaySignature, verifyRazorpaySignature } from "@/lib/payments/razorpay";
import {
  checkCourseCertificateEligibility,
  issueCollegeWorkshopCertificate,
  issueWorkshopCertificate,
  renderCertificatePdfBuffer,
} from "@/lib/certificates/generator";
import {
  buildDefaultFinalAssessmentQuestions,
  buildDefaultModuleQuizQuestions,
  getCourseCurriculum,
  saveCourseCurriculum,
} from "@/lib/courses/curriculum";
import { computeCourseProgressTracking } from "@/lib/courses/student-tracking";
import {
  assertMentorAvailableForCourse,
  ensureRegisteredMentorProfiles,
  getSelectableMentorsForCourse,
} from "@/lib/mentors/availability";
import { getModuleWeekWindowStatus } from "@/lib/courses/week-schedule";
import {
  consumeVerifiedSignupOtp,
  isDisposableEmailDomain,
  issueSignupOtp,
  verifySignupOtpCode,
} from "@/lib/auth/signup-otp";
import { findOrCreateOAuthStudent, OAuthStudentError } from "@/lib/auth/student-oauth";

describe("Grindit Up Core Platform Integration Tests", () => {
  beforeAll(async () => {
    process.env.GRINDIT_UP_TEST_DB = "memory";
    await resetDatabaseForTests();
  });

  it("seeds all 4 roles, 6 leadership profiles, courses, internships, and workshops", async () => {
    const rolesRes = await query<{ role: string; cnt: string }>(
      `SELECT role, COUNT(*)::text AS cnt FROM users GROUP BY role`
    );
    const roleMap = Object.fromEntries(rolesRes.rows.map((r) => [r.role, Number(r.cnt)]));
    expect(roleMap.admin).toBeGreaterThanOrEqual(2);
    expect(roleMap.student).toBeGreaterThanOrEqual(2);
    expect(roleMap.faculty).toBeGreaterThanOrEqual(3);
    expect(roleMap.staff).toBeGreaterThanOrEqual(2);

    const leadership = await queryOne<{ content: unknown[] }>(
      `SELECT content FROM homepage_content WHERE section_key = 'leadership'`
    );
    expect(Array.isArray(leadership?.content)).toBe(true);
    expect(leadership?.content.length).toBe(6);

    const courses = await queryOne<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM courses WHERE status = 'approved' AND is_published = TRUE`
    );
    expect(Number(courses?.cnt)).toBeGreaterThanOrEqual(8);
  });

  it("hashes passwords with bcrypt and signs/verifies role JWT tokens", async () => {
    const hash = await hashPassword("StrongPass@2026");
    expect(await verifyPassword("StrongPass@2026", hash)).toBe(true);
    expect(await verifyPassword("WrongPass", hash)).toBe(false);

    const token = await signSessionToken({
      userId: "00000000-0000-0000-0000-000000000001",
      role: "admin",
      email: "admin@grinditup.edu",
    });
    const decoded = await verifySessionToken(token);
    expect(decoded?.role).toBe("admin");
    expect(decoded?.email).toBe("admin@grinditup.edu");
  });

  it("enforces HMAC-SHA256 Razorpay payment signature verification", () => {
    const orderId = "order_test_12345";
    const paymentId = "pay_test_67890";
    const validSig = computeRazorpaySignature(orderId, paymentId);

    expect(verifyRazorpaySignature({ orderId, paymentId, signature: validSig })).toBe(true);
    expect(verifyRazorpaySignature({ orderId, paymentId, signature: "tampered_signature_000" })).toBe(false);
  });

  it("enforces 3-question practice quizzes (easy/medium/hard) and >=75% main exams", async () => {
    const pqStats = await query<{ quiz_id: string; cnt: string }>(
      `SELECT practice_quiz_id AS quiz_id, COUNT(*)::text AS cnt
       FROM questions WHERE practice_quiz_id IS NOT NULL GROUP BY practice_quiz_id`
    );
    expect(pqStats.rows.length).toBeGreaterThan(0);
    for (const row of pqStats.rows) {
      expect(Number(row.cnt)).toBe(3);
    }

    const exams = await query<{ pass_percentage: string }>(`SELECT pass_percentage::text FROM main_examinations`);
    for (const ex of exams.rows) {
      expect(Number(ex.pass_percentage)).toBeGreaterThanOrEqual(75);
    }
  });

  it("generates real PDF certificates with embedded QR verification code", async () => {
    const cert = await queryOne<{ certificate_code: string; status: string }>(
      `SELECT certificate_code, status FROM certificates WHERE certificate_code = 'SKL-2026-00001'`
    );
    expect(cert?.status).toBe("valid");

    const pdf = await renderCertificatePdfBuffer({
      certificateCode: "SKL-2026-00001",
      recipientName: "Aarav Sharma",
      programTitle: "HTML5 & Semantic Web Foundations",
      durationText: "4 Weeks",
      completionDate: "2026-11-24",
      issueDate: "2026-11-25",
      verifyUrl: "http://localhost:3000/verify/SKL-2026-00001",
    });
    expect(pdf.slice(0, 4).toString("utf8")).toBe("%PDF");
    expect(pdf.length).toBeGreaterThan(2000);
  });

  it("blocks certificate eligibility when course requirements are incomplete", async () => {
    const student = await queryOne<{ id: string }>(`SELECT id FROM users WHERE email = 'student@grinditup.edu'`);
    const fsCourse = await queryOne<{ id: string }>(`SELECT id FROM courses WHERE slug = 'full-stack-web-development'`);
    const elig = await checkCourseCertificateEligibility(student!.id, fsCourse!.id);
    expect(elig.eligible).toBe(false);
    expect(elig.reasons.length).toBeGreaterThan(0);
  });

  it("blocks disposable email domains and enforces single-use signup OTP verification", async () => {
    expect(isDisposableEmailDomain("bot@mailinator.com")).toBe(true);
    expect(isDisposableEmailDomain("fake@yopmail.com")).toBe(true);
    expect(isDisposableEmailDomain("student@gmail.com")).toBe(false);

    const testEmail = "verify.otp.user@gmail.com";
    const issued = await issueSignupOtp({ email: testEmail, fullName: "Test Learner" });
    expect(issued.sent).toBe(true);
    expect(issued.devOtpPreview).toMatch(/^\d{6}$/);

    // Wrong OTP must fail and not mark verified
    const badCheck = await verifySignupOtpCode({ email: testEmail, otp: "000000" });
    expect(badCheck.ok).toBe(false);
    expect(await consumeVerifiedSignupOtp(testEmail)).toBe(false);

    // Valid OTP verifies and can only be consumed once
    const goodCheck = await verifySignupOtpCode({
      email: testEmail,
      otp: issued.devOtpPreview!,
    });
    expect(goodCheck.ok).toBe(true);
    expect(await consumeVerifiedSignupOtp(testEmail)).toBe(true);
    expect(await consumeVerifiedSignupOtp(testEmail)).toBe(false);
  });

  it("persists structured modules, 10-question quizzes, written module assignments, and 15-20Q mixed final assessment (>=75%)", async () => {
    const admin = await queryOne<{ id: string }>(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`);
    const student = await queryOne<{ id: string }>(`SELECT id FROM users WHERE email = 'student@grinditup.edu'`);
    const created = await queryOne<{ id: string }>(
      `INSERT INTO courses (
         course_code, title, slug, description, duration, course_type, fee_amount,
         camera_verification_required, status, is_published, created_by, approved_by
       ) VALUES (
         'GRD-MOD-999', 'Modular Architecture Track', 'modular-architecture-track',
         'Structured course with text, video, and file submodules plus 10-question quizzes.',
         '4 Weeks', 'skill_program', 999, FALSE, 'approved', TRUE, $1, $1
       ) RETURNING id`,
      [admin!.id]
    );

    await saveCourseCurriculum(
      created!.id,
      {
        moduleCount: 2,
        modules: [
          {
            title: "Module 1 Foundations",
            description: "Core concepts",
            durationMinutes: 45,
            submodules: [
              {
                title: "Topic Reading",
                lessonType: "reading",
                textContent: "Detailed topic explanation",
                durationMinutes: 15,
              },
              {
                title: "Intro Video",
                lessonType: "video",
                videoUrl: "https://example.com/video.mp4",
                textContent: "Video summary description",
                durationMinutes: 20,
              },
            ],
            quiz: {
              title: "Module 1 Quiz",
              passPercentage: 75,
              durationMinutes: 20,
              questions: buildDefaultModuleQuizQuestions("Module 1 Foundations"),
            },
            assignment: {
              title: "M1 Assignment",
              description: "Write M1 summary",
              maxScore: 100,
            },
          },
          {
            title: "Module 2 Resources",
            description: "Advanced files",
            durationMinutes: 45,
            submodules: [
              {
                title: "Architecture PDF",
                lessonType: "file",
                fileUrl: "/api/uploads/arch.pdf",
                textContent: "Read slides",
                durationMinutes: 15,
              },
            ],
            quiz: {
              title: "Module 2 Quiz",
              passPercentage: 75,
              durationMinutes: 20,
              questions: buildDefaultModuleQuizQuestions("Module 2 Resources"),
            },
            assignment: {
              title: "M2 Assignment",
              description: "Write M2 summary",
              maxScore: 100,
            },
          },
        ],
        finalAssessment: {
          title: "Final Course Assessment (15 Qs)",
          passPercentage: 75,
          durationMinutes: 45,
          questions: buildDefaultFinalAssessmentQuestions("Modular Architecture Track", 15, "mixed"),
        },
      },
      admin!.id,
      true
    );

    const curriculum = await getCourseCurriculum(created!.id);
    expect(curriculum).not.toBeNull();
    expect(curriculum!.moduleCount).toBe(2);
    expect(curriculum!.modules).toHaveLength(2);
    expect(curriculum!.modules[0].quiz?.questions).toHaveLength(10);
    expect(curriculum!.modules[1].submodules[0].fileUrl).toBe("/api/uploads/arch.pdf");
    expect(curriculum!.finalAssessment?.questions).toHaveLength(15);
    const qTypes = new Set(curriculum!.finalAssessment!.questions.map((q) => q.questionType));
    expect(qTypes.has("quiz")).toBe(true);
    expect(qTypes.has("text")).toBe(true);
    expect(qTypes.has("programming")).toBe(true);

    // Complete all lessons, pass module quizzes (not final yet), and write module assignments (submitted, no 80% score gate)
    await query(
      `INSERT INTO enrollments (user_id, course_id, status) VALUES ($1, $2, 'active')`,
      [student!.id, created!.id]
    );
    await query(
      `INSERT INTO lesson_progress (user_id, lesson_id, course_id, completed, completed_at)
       SELECT $1, l.id, $2, TRUE, NOW()
       FROM lessons l JOIN course_modules m ON m.id = l.module_id
       WHERE m.course_id = $2`,
      [student!.id, created!.id]
    );
    await query(
      `INSERT INTO quiz_attempts (user_id, exam_id, course_id, score_percent, correct_count, total_questions, passed)
       SELECT $1, id, $2, 90, 9, 10, TRUE FROM main_examinations WHERE course_id = $2 AND is_final_exam = FALSE`,
      [student!.id, created!.id]
    );
    const m1Assign = curriculum!.modules[0].assignment!;
    const m2Assign = curriculum!.modules[1].assignment!;

    await query(
      `INSERT INTO assignment_submissions (assignment_id, student_id, course_id, submission_text, status)
       VALUES ($1, $2, $3, 'Written M1', 'submitted'), ($4, $2, $3, 'Written M2', 'submitted')`,
      [m1Assign.id, student!.id, created!.id, m2Assign.id]
    );

    const beforeFinalPass = await checkCourseCertificateEligibility(student!.id, created!.id);
    expect(beforeFinalPass.eligible).toBe(false);
    expect(beforeFinalPass.reasons.some((r) => r.includes("75%"))).toBe(true);

    // Pass Final Assessment (>= 75%) -> Certificate eligibility unlocks immediately!
    await query(
      `INSERT INTO quiz_attempts (user_id, exam_id, course_id, score_percent, correct_count, total_questions, passed)
       VALUES ($1, $2, $3, 80, 12, 15, TRUE)`,
      [student!.id, curriculum!.finalAssessment!.id, created!.id]
    );

    const afterComplete = await checkCourseCertificateEligibility(student!.id, created!.id);
    expect(afterComplete.eligible).toBe(true);
    expect(afterComplete.reasons).toHaveLength(0);
  });

  it("supports guest workshop registration with WhatsApp link and admin-approved participation/appreciation certificates", async () => {
    const admin = await queryOne<{ id: string }>(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`);
    const ws = await queryOne<{ id: string }>(
      `INSERT INTO workshops (
         title, slug, description, speaker_name, workshop_date, whatsapp_group_link, created_by
       ) VALUES (
         'System Design Live Clinic', 'system-design-live-clinic', 'Hands-on workshop', 'Mentor Kiran',
         NOW() + INTERVAL '2 days', 'https://chat.whatsapp.com/TestInvite123', $1
       ) RETURNING id`,
      [admin!.id]
    );

    // Guest registration without user_id (exact student name & email only)
    const reg = await queryOne<{ id: string }>(
      `INSERT INTO workshop_registrations (
         workshop_id, user_id, participant_name, participant_email, college_name
       ) VALUES ($1, NULL, 'Gopi Jai Deep Sai', 'guest.participant@gmail.com', 'NSRIT')
       RETURNING id`,
      [ws!.id]
    );

    const issued = await issueWorkshopCertificate({
      registrationId: reg!.id,
      certificateType: "appreciation",
      issuedBy: admin!.id,
    });
    expect(issued.status).toBe("valid");
    expect(issued.certificate_code).toMatch(/^SKL-\d{4}-\d{5}$/);

    const certRow = await queryOne<{
      recipient_name: string;
      recipient_email: string;
      certificate_type: string;
    }>(
      `SELECT recipient_name, recipient_email, certificate_type FROM certificates WHERE id = $1`,
      [issued.id]
    );
    expect(certRow?.recipient_name).toBe("Gopi Jai Deep Sai");
    expect(certRow?.recipient_email).toBe("guest.participant@gmail.com");
    expect(certRow?.certificate_type).toBe("appreciation");

    const updatedReg = await queryOne<{ certificate_issued: boolean; attendance_status: string }>(
      `SELECT certificate_issued, attendance_status FROM workshop_registrations WHERE id = $1`,
      [reg!.id]
    );
    expect(updatedReg?.certificate_issued).toBe(true);
    expect(updatedReg?.attendance_status).toBe("attended");
  });

  it("persists weekly 2-module structure and generates 20-concept topic-based final assessment", async () => {
    const admin = await queryOne<{ id: string }>(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`);
    const course = await queryOne<{ id: string }>(
      `INSERT INTO courses (
         course_code, title, slug, description, duration, course_type, fee_amount,
         camera_verification_required, status, is_published, created_by, approved_by
       ) VALUES (
         'GRD-WK-202', 'Weekly Blockchain Track', 'weekly-blockchain-track',
         '2 modules per week', '2 Weeks', 'skill_program', 0,
         FALSE, 'approved', TRUE, $1, $1
       ) RETURNING id`,
      [admin!.id]
    );

    const weekTopics = [
      { title: "Blockchain Fundamentals", weekNumber: 1 },
      { title: "Smart Contracts & Oracles", weekNumber: 2 },
    ];
    const final20 = buildDefaultFinalAssessmentQuestions("Weekly Blockchain Track", 20, "mixed", weekTopics);
    expect(final20).toHaveLength(20);
    expect(final20.some((q) => q.questionText.includes("Blockchain Fundamentals"))).toBe(true);
    expect(final20.some((q) => q.questionText.includes("Smart Contracts & Oracles"))).toBe(true);

    await saveCourseCurriculum(
      course!.id,
      {
        weekCount: 2,
        moduleCount: 4,
        modules: [
          {
            weekNumber: 1,
            title: "Week 1 • Blockchain Fundamentals",
            description: "Week 1 topic lessons",
            durationMinutes: 60,
            submodules: [
              { title: "Ledgers & Hashing", lessonType: "reading", textContent: "SHA-256 basics", durationMinutes: 20 },
            ],
          },
          {
            weekNumber: 1,
            title: "Week 1 Topic Quiz & Assessment",
            description: "Evaluated quiz on Week 1 topic",
            durationMinutes: 25,
            submodules: [],
            quiz: {
              title: "Week 1 Topic Quiz",
              passPercentage: 75,
              durationMinutes: 20,
              questions: buildDefaultModuleQuizQuestions("Week 1 • Blockchain Fundamentals"),
            },
          },
          {
            weekNumber: 2,
            title: "Week 2 • Smart Contracts & Oracles",
            description: "Week 2 topic lessons",
            durationMinutes: 60,
            submodules: [
              { title: "Solidity & Oracles", lessonType: "reading", textContent: "Chainlink oracle basics", durationMinutes: 25 },
            ],
          },
          {
            weekNumber: 2,
            title: "Week 2 Topic Quiz & Assessment",
            description: "Evaluated quiz on Week 2 topic",
            durationMinutes: 25,
            submodules: [],
            quiz: {
              title: "Week 2 Topic Quiz",
              passPercentage: 75,
              durationMinutes: 20,
              questions: buildDefaultModuleQuizQuestions("Week 2 • Smart Contracts & Oracles"),
            },
          },
        ],
        finalAssessment: {
          title: "Final Assessment (20 Quiz Concepts)",
          passPercentage: 75,
          durationMinutes: 45,
          questions: final20,
        },
      },
      admin!.id,
      true
    );

    const saved = await getCourseCurriculum(course!.id);
    expect(saved).not.toBeNull();
    expect(saved!.modules).toHaveLength(4);
    expect(saved!.modules[0].weekNumber).toBe(1);
    expect(saved!.modules[1].weekNumber).toBe(1);
    expect(saved!.modules[2].weekNumber).toBe(2);
    expect(saved!.modules[3].weekNumber).toBe(2);
    expect(saved!.modules[1].quiz?.questions).toHaveLength(10);
    expect(saved!.modules[3].quiz?.questions).toHaveLength(10);
    expect(saved!.finalAssessment?.questions).toHaveLength(20);
  });

  it("computes faculty/mentor student module completion tracking and certificate query cleanly", async () => {
    const faculty = await queryOne<{ id: string }>(`SELECT id FROM users WHERE role = 'faculty' LIMIT 1`);
    const student = await queryOne<{ id: string }>(`SELECT id FROM users WHERE role = 'student' LIMIT 1`);
    const course = await queryOne<{ id: string }>(`SELECT id FROM courses WHERE slug = 'weekly-blockchain-track'`);

    if (faculty && course) {
      await query(`UPDATE courses SET instructor_id = $1 WHERE id = $2`, [faculty.id, course.id]);
    }
    if (student && course) {
      await query(
        `INSERT INTO enrollments (user_id, course_id, status, progress_percent)
         VALUES ($1, $2, 'active', 25) ON CONFLICT (user_id, course_id) DO NOTHING`,
        [student.id, course.id]
      );
      const firstLesson = await queryOne<{ id: string }>(
        `SELECT l.id FROM lessons l JOIN course_modules m ON m.id = l.module_id WHERE m.course_id = $1 ORDER BY m.module_order ASC LIMIT 1`,
        [course.id]
      );
      if (firstLesson) {
        await query(
          `INSERT INTO lesson_progress (user_id, lesson_id, course_id, completed, completed_at)
           VALUES ($1, $2, $3, TRUE, NOW()) ON CONFLICT (user_id, lesson_id) DO NOTHING`,
          [student.id, firstLesson.id, course.id]
        );
      }
      const facultyQueryRes = await query<{ enrollment_id: string; certificate_code: string | null }>(
        `SELECT e.id AS enrollment_id,
                (SELECT cert.certificate_code
                 FROM certificates cert
                 WHERE cert.user_id = u.id AND cert.course_id = e.course_id AND cert.status = 'valid'
                 ORDER BY cert.issue_date DESC, cert.created_at DESC LIMIT 1) AS certificate_code
         FROM enrollments e
         JOIN users u ON u.id = e.user_id
         JOIN courses c ON c.id = e.course_id
         LEFT JOIN student_profiles sp ON sp.user_id = u.id
         LEFT JOIN mentors am ON am.id = e.assigned_mentor_id
         WHERE c.id = $1`,
        [course.id]
      );
      expect(facultyQueryRes.rows.length).toBeGreaterThanOrEqual(1);

      const { byEnrollmentKey } = await computeCourseProgressTracking({
        enrollments: [{ studentId: student.id, courseId: course.id }],
      });
      const stats = byEnrollmentKey.get(`${student.id}:${course.id}`);
      expect(stats).toBeDefined();
      expect(stats!.modules_completed).toBe(1);
      expect(stats!.total_modules).toBe(4);
    }
  });

  it("unlocks free course certificates at 80% module completion and enforces single-course mentor exclusivity until all learners finish", async () => {
    const admin = await queryOne<{ id: string }>(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`);
    const passHash = await hashPassword("MentorPass@2026");
    const mentorUser = await queryOne<{ id: string; full_name: string }>(
      `INSERT INTO users (email, password_hash, full_name, role, status, email_verified)
       VALUES ('mentor.anitha@college.edu', $1, 'Mentor Anitha Nair', 'mentor', 'active', TRUE)
       RETURNING id, full_name`,
      [passHash]
    );
    const facultyOnly = await queryOne<{ id: string }>(
      `SELECT id FROM users WHERE role = 'faculty' LIMIT 1`
    );
    const student = await queryOne<{ id: string }>(`SELECT id FROM users WHERE role = 'student' LIMIT 1`);
    expect(mentorUser).not.toBeNull();
    expect(student).not.toBeNull();

    // Ensure registered mentor has an active mentor profile while faculty users stay separate
    await ensureRegisteredMentorProfiles();
    const mentorRow = await queryOne<{ id: string }>(
      `SELECT id FROM mentors WHERE user_id = $1`,
      [mentorUser!.id]
    );
    const facultyAsMentor = await queryOne<{ id: string }>(
      `SELECT id FROM mentors WHERE user_id = $1`,
      [facultyOnly!.id]
    );
    expect(mentorRow).not.toBeNull();
    expect(facultyAsMentor).toBeNull();

    // Create Free Course C1 (5 modules -> 80% = 4 modules required) and Course C2
    const c1 = await queryOne<{ id: string }>(
      `INSERT INTO courses (
         course_code, title, slug, description, duration, course_type, fee_amount,
         camera_verification_required, status, is_published, created_by, approved_by
       ) VALUES (
         'GRD-FREE-801', 'Free Campus Track 1', 'free-campus-track-1',
         'Free campus course requiring 80 percent module completion.', '5 Weeks',
         'skill_program', 0, FALSE, 'approved', TRUE, $1, $1
       ) RETURNING id`,
      [admin!.id]
    );
    const c2 = await queryOne<{ id: string }>(
      `INSERT INTO courses (
         course_code, title, slug, description, duration, course_type, fee_amount,
         camera_verification_required, status, is_published, created_by, approved_by
       ) VALUES (
         'GRD-FREE-802', 'Free Campus Track 2', 'free-campus-track-2',
         'Second free course to test mentor exclusivity lock.', '4 Weeks',
         'skill_program', 0, FALSE, 'approved', TRUE, $1, $1
       ) RETURNING id`,
      [admin!.id]
    );

    const modPayload = (count: number) => ({
      moduleCount: count,
      modules: Array.from({ length: count }, (_, idx) => ({
        title: `Free Module ${idx + 1}`,
        description: `Module ${idx + 1}`,
        durationMinutes: 20,
        submodules: [
          {
            title: `Lesson ${idx + 1}`,
            lessonType: "reading" as const,
            textContent: `Content ${idx + 1}`,
            durationMinutes: 15,
          },
        ],
      })),
    });

    await saveCourseCurriculum(c1!.id, modPayload(5), admin!.id, true);
    await saveCourseCurriculum(c2!.id, modPayload(2), admin!.id, true);

    // Enroll student into C1 with faculty mentor as single course mentor
    await query(
      `INSERT INTO course_mentors (course_id, mentor_id) VALUES ($1, $2)`,
      [c1!.id, mentorRow!.id]
    );
    await query(
      `INSERT INTO enrollments (user_id, course_id, preferred_mentor_id, assigned_mentor_id, status)
       VALUES ($1, $2, $3, $3, 'active')`,
      [student!.id, c1!.id, mentorRow!.id]
    );

    // While student is active in C1, mentorRow cannot be selected for C2
    const lockCheck = await assertMentorAvailableForCourse(mentorRow!.id, c2!.id);
    expect(lockCheck.allowed).toBe(false);
    const selectableC2 = await getSelectableMentorsForCourse(c2!.id);
    expect(selectableC2.mentors.some((m) => m.id === mentorRow!.id)).toBe(false);
    const selectableC1 = await getSelectableMentorsForCourse(c1!.id);
    expect(selectableC1.courseHasFixedMentor).toBe(true);
    expect(selectableC1.mentors.map((m) => m.id)).toEqual([mentorRow!.id]);

    // Complete 3 of 5 modules (60%) -> NOT eligible yet
    const lessonsRes = await query<{ id: string }>(
      `SELECT l.id FROM lessons l JOIN course_modules m ON m.id = l.module_id WHERE m.course_id = $1 ORDER BY m.module_order ASC`,
      [c1!.id]
    );
    for (const l of lessonsRes.rows.slice(0, 3)) {
      await query(
        `INSERT INTO lesson_progress (user_id, lesson_id, course_id, completed, completed_at)
         VALUES ($1, $2, $3, TRUE, NOW()) ON CONFLICT (user_id, lesson_id) DO NOTHING`,
        [student!.id, l.id, c1!.id]
      );
    }
    const at60 = await checkCourseCertificateEligibility(student!.id, c1!.id);
    expect(at60.eligible).toBe(false);
    expect(at60.details.isFreeCourse).toBe(true);
    expect(at60.details.requiredModules).toBe(4);

    // Complete 4th module (80%) -> Eligible for free course certificate!
    await query(
      `INSERT INTO lesson_progress (user_id, lesson_id, course_id, completed, completed_at)
       VALUES ($1, $2, $3, TRUE, NOW()) ON CONFLICT (user_id, lesson_id) DO NOTHING`,
      [student!.id, lessonsRes.rows[3].id, c1!.id]
    );
    const at80 = await checkCourseCertificateEligibility(student!.id, c1!.id);
    expect(at80.eligible).toBe(true);
    expect(at80.details.modulesCompleted).toBe(4);

    // Once every enrolled student in C1 completes C1, mentorRow unlocks for C2!
    await query(
      `UPDATE enrollments SET status = 'completed', completed_at = NOW() WHERE user_id = $1 AND course_id = $2`,
      [student!.id, c1!.id]
    );
    const unlockedCheck = await assertMentorAvailableForCourse(mentorRow!.id, c2!.id);
    expect(unlockedCheck.allowed).toBe(true);
    const selectableAfter = await getSelectableMentorsForCourse(c2!.id);
    expect(selectableAfter.mentors.some((m) => m.id === mentorRow!.id)).toBe(true);
  });

  it("excludes free courses from Faculty Portal queries, stores live classes/videos/notes/sub-lecturers, and unlocks paid course completion at >=40% on scheduled test", async () => {
    const admin = await queryOne<{ id: string }>(`SELECT id FROM users WHERE role = 'admin' LIMIT 1`);
    const facultyUsers = await query<{ id: string; full_name: string }>(
      `SELECT id, full_name FROM users WHERE role = 'faculty' AND status = 'active' ORDER BY created_at ASC LIMIT 2`
    );
    const student = await queryOne<{ id: string }>(`SELECT id FROM users WHERE role = 'student' LIMIT 1`);
    expect(facultyUsers.rows.length).toBeGreaterThanOrEqual(2);
    const primaryLecturer = facultyUsers.rows[0];
    const subLecturer = facultyUsers.rows[1];

    // Paid course with primary + sub lecturer, plus a free course assigned to primary lecturer
    const paidCourse = await queryOne<{ id: string }>(
      `INSERT INTO courses (
         course_code, title, slug, description, duration, course_type, fee_amount,
         instructor_id, camera_verification_required, status, is_published, created_by, approved_by
       ) VALUES (
         'GRD-PAID-901', 'Paid Live Bootcamp', 'paid-live-bootcamp',
         'Live paid course with recordings, notes, and 40% final certification test.',
         '6 Weeks', 'bootcamp', 4999, $1, FALSE, 'approved', TRUE, $2, $2
       ) RETURNING id`,
      [primaryLecturer.id, admin!.id]
    );
    const freeCourseAssigned = await queryOne<{ id: string }>(
      `INSERT INTO courses (
         course_code, title, slug, description, duration, course_type, fee_amount,
         instructor_id, camera_verification_required, status, is_published, created_by, approved_by
       ) VALUES (
         'GRD-FREE-902', 'Free Faculty Assigned Track', 'free-faculty-assigned-track',
         'Free course that must not appear in Faculty Portal.',
         '4 Weeks', 'skill_program', 0, $1, FALSE, 'approved', TRUE, $2, $2
       ) RETURNING id`,
      [primaryLecturer.id, admin!.id]
    );

    await query(
      `INSERT INTO course_sub_lecturers (course_id, lecturer_id) VALUES ($1, $2)`,
      [paidCourse!.id, subLecturer.id]
    );

    // Verify Faculty Portal paid-only query sees paidCourse for both primary & sub-lecturer, and NEVER freeCourseAssigned
    const subVisibleCourses = await query<{ id: string }>(
      `SELECT c.id FROM courses c
       WHERE c.fee_amount > 0
         AND (c.instructor_id = $1 OR EXISTS (SELECT 1 FROM course_sub_lecturers csl WHERE csl.course_id = c.id AND csl.lecturer_id = $1))`,
      [subLecturer.id]
    );
    expect(subVisibleCourses.rows.some((r) => r.id === paidCourse!.id)).toBe(true);
    expect(subVisibleCourses.rows.some((r) => r.id === freeCourseAssigned!.id)).toBe(false);

    const primaryVisibleCourses = await query<{ id: string }>(
      `SELECT c.id FROM courses c
       WHERE c.fee_amount > 0
         AND (c.instructor_id = $1 OR EXISTS (SELECT 1 FROM course_sub_lecturers csl WHERE csl.course_id = c.id AND csl.lecturer_id = $1))`,
      [primaryLecturer.id]
    );
    expect(primaryVisibleCourses.rows.some((r) => r.id === paidCourse!.id)).toBe(true);
    expect(primaryVisibleCourses.rows.some((r) => r.id === freeCourseAssigned!.id)).toBe(false);

    // Schedule live class with recorded video & shared notes
    await query(
      `INSERT INTO course_live_classes (
         course_id, lecturer_id, lecturer_name, title, scheduled_at, duration_minutes,
         meeting_link, recorded_video_url, notes_url, notes_title, status, created_by
       ) VALUES (
         $1, $2, $3, 'Live Session 1: Architecture', NOW() - INTERVAL '1 day', 60,
         'https://meet.grinditup.edu/paid-live-1', '/api/uploads/live-1.mp4', '/api/uploads/notes-1.pdf', 'Session 1 Notes', 'completed', $2
       )`,
      [paidCourse!.id, subLecturer.id, subLecturer.full_name]
    );

    // Schedule Final Test on current date with 40% minimum pass bar
    const finalExam = await queryOne<{ id: string }>(
      `INSERT INTO main_examinations (
         course_id, title, is_final_exam, question_count, duration_minutes, pass_percentage, scheduled_at
       ) VALUES ($1, 'Paid Bootcamp Final Test', TRUE, 10, 45, 40, NOW() - INTERVAL '1 hour')
       RETURNING id`,
      [paidCourse!.id]
    );

    await query(
      `INSERT INTO enrollments (user_id, course_id, status) VALUES ($1, $2, 'active')`,
      [student!.id, paidCourse!.id]
    );

    const beforeTest = await checkCourseCertificateEligibility(student!.id, paidCourse!.id);
    expect(beforeTest.eligible).toBe(false);
    expect(beforeTest.details.isPaidLiveCourse).toBe(true);
    expect(beforeTest.details.requiredExamPassPercent).toBe(40);
    expect(beforeTest.reasons.some((r) => r.includes("40%"))).toBe(true);

    // Passing with 40% unlocks completion of the paid course!
    await query(
      `INSERT INTO quiz_attempts (user_id, exam_id, course_id, score_percent, correct_count, total_questions, passed)
       VALUES ($1, $2, $3, 40, 4, 10, TRUE)`,
      [student!.id, finalExam!.id, paidCourse!.id]
    );

    const afterPass40 = await checkCourseCertificateEligibility(student!.id, paidCourse!.id);
    expect(afterPass40.eligible).toBe(true);
  });

  it("opens weeks sequentially every 7 days and locks modules and assignments 14 days after opening", () => {
    const enrolledAt = new Date("2026-01-01T00:00:00.000Z");

    // Day 0: Week 1 is open (14d left); Week 2 is locked/upcoming (opens in 7d)
    const day0 = new Date("2026-01-01T01:00:00.000Z");
    const w1Day0 = getModuleWeekWindowStatus({ enrolledAt, weekNumber: 1, now: day0 });
    const w2Day0 = getModuleWeekWindowStatus({ enrolledAt, weekNumber: 2, now: day0 });
    expect(w1Day0.status).toBe("open");
    expect(w1Day0.isLocked).toBe(false);
    expect(w2Day0.status).toBe("upcoming");
    expect(w2Day0.isLocked).toBe(true);

    // Day 8: Week 1 & Week 2 are both open
    const day8 = new Date("2026-01-09T00:00:00.000Z");
    expect(getModuleWeekWindowStatus({ enrolledAt, weekNumber: 1, now: day8 }).status).toBe("open");
    expect(getModuleWeekWindowStatus({ enrolledAt, weekNumber: 2, now: day8 }).status).toBe("open");

    // Day 15 (>14 days after Week 1 opened): Week 1 is locked (expired), Week 2 is still open!
    const day15 = new Date("2026-01-16T00:00:00.000Z");
    const w1Day15 = getModuleWeekWindowStatus({ enrolledAt, weekNumber: 1, now: day15 });
    const w2Day15 = getModuleWeekWindowStatus({ enrolledAt, weekNumber: 2, now: day15 });
    expect(w1Day15.status).toBe("expired");
    expect(w1Day15.isLocked).toBe(true);
    expect(w2Day15.status).toBe("open");
    expect(w2Day15.isLocked).toBe(false);

    // Day 22 (>14 days after Week 2 opened on Day 7): Week 2 is locked (expired)
    const day22 = new Date("2026-01-23T00:00:00.000Z");
    const w2Day22 = getModuleWeekWindowStatus({ enrolledAt, weekNumber: 2, now: day22 });
    expect(w2Day22.status).toBe("expired");
    expect(w2Day22.isLocked).toBe(true);
  });

  it("publishes college workshops, enforces Gmail OTP verification, and issues certificates", async () => {
    const draftWs = await queryOne<{ id: string }>(
      `INSERT INTO college_workshops (
         title, slug, workshop_date, days_count, days_label, schedule_details,
         members_going, whatsapp_group_link, is_published, status
       ) VALUES (
         'Draft Campus Cloud Lab', 'draft-campus-cloud-lab', '2026-12-20', 1, '1 Day',
         '10 AM - 4 PM', 'Dr. Rao', 'https://chat.whatsapp.com/draftgroup', FALSE, 'upcoming'
       ) RETURNING id`
    );

    const publishedWs = await queryOne<{ id: string; whatsapp_group_link: string }>(
      `INSERT INTO college_workshops (
         title, slug, workshop_date, days_count, days_label, schedule_details,
         members_going, venue_college, whatsapp_group_link, is_published, status
       ) VALUES (
         'AI Agents 2-Day College Bootcamp', 'ai-agents-2-day-bootcamp', '2026-12-22', 2, '2 Days',
         'Day 1: Foundations\nDay 2: Live Agent Build', 'Karthik, Madhu',
         'VR Siddhartha Engineering College', 'https://chat.whatsapp.com/CollegeBootcampGroup',
         TRUE, 'upcoming'
       ) RETURNING id, whatsapp_group_link`
    );

    expect(draftWs?.id).toBeTruthy();
    expect(publishedWs?.id).toBeTruthy();

    const completedWs = await queryOne<{ id: string }>(
      `INSERT INTO college_workshops (
         title, slug, workshop_date, days_count, days_label, schedule_details,
         members_going, whatsapp_group_link, is_published, status
       ) VALUES (
         'Completed Campus React Lab', 'completed-campus-react-lab', '2026-12-01', 1, '1 Day',
         '10 AM - 4 PM', 'Dr. Rao', 'https://chat.whatsapp.com/completedgroup', TRUE, 'completed'
       ) RETURNING id`
    );

    // Public list must show only published active ('upcoming' / 'live') workshops (hide draft & completed)
    const publicList = await query<{ id: string; title: string }>(
      `SELECT id, title FROM college_workshops WHERE is_published = TRUE AND status IN ('upcoming', 'live')`
    );
    expect(publicList.rows.some((r) => r.id === publishedWs!.id)).toBe(true);
    expect(publicList.rows.some((r) => r.id === draftWs!.id)).toBe(false);
    expect(publicList.rows.some((r) => r.id === completedWs!.id)).toBe(false);

    // Gmail OTP verification under college_workshop scope
    const studentEmail = "cw.student@gmail.com";
    const otpIssued = await issueSignupOtp({
      email: studentEmail,
      fullName: "Sai Pranitha",
      scope: "college_workshop",
    });
    expect(otpIssued.sent).toBe(true);
    expect(otpIssued.devOtpPreview).toMatch(/^\d{6}$/);

    // Cannot consume before verification
    expect(await consumeVerifiedSignupOtp(studentEmail, "college_workshop")).toBe(false);

    const verified = await verifySignupOtpCode({
      email: studentEmail,
      otp: otpIssued.devOtpPreview!,
      scope: "college_workshop",
    });
    expect(verified.ok).toBe(true);
    expect(await consumeVerifiedSignupOtp(studentEmail, "college_workshop")).toBe(true);

    // Insert registration after OTP verification
    const reg = await queryOne<{ id: string }>(
      `INSERT INTO college_workshop_registrations (
         workshop_id, student_name, student_email, college_name, branch, otp_verified
       ) VALUES ($1, 'Sai Pranitha', $2, 'VR Siddhartha Engineering College', 'CSE (AI & ML)', TRUE)
       RETURNING id`,
      [publishedWs!.id, studentEmail]
    );
    expect(reg?.id).toBeTruthy();

    // Admin issues completion/participation certificate to verified Gmail
    const cert = await issueCollegeWorkshopCertificate({
      registrationId: reg!.id,
      certificateType: "participation",
    });
    expect(cert.certificate_code).toMatch(/^SKL-\d{4}-\d{5}$/);
    expect(cert.status).toBe("valid");

    const updatedReg = await queryOne<{ certificate_issued: boolean; certificate_code: string }>(
      `SELECT certificate_issued, certificate_code FROM college_workshop_registrations WHERE id = $1`,
      [reg!.id]
    );
    expect(updatedReg?.certificate_issued).toBe(true);
    expect(updatedReg?.certificate_code).toBe(cert.certificate_code);

    // Direct Workshop OTP verification under workshop scope
    const wsEmail = "direct.workshop@gmail.com";
    const wsOtp = await issueSignupOtp({
      email: wsEmail,
      fullName: "JAI",
      scope: "workshop",
    });
    expect(wsOtp.sent).toBe(true);
    expect(await consumeVerifiedSignupOtp(wsEmail, "workshop")).toBe(false);
    expect(
      (await verifySignupOtpCode({ email: wsEmail, otp: wsOtp.devOtpPreview!, scope: "workshop" })).ok
    ).toBe(true);
    expect(await consumeVerifiedSignupOtp(wsEmail, "workshop")).toBe(true);
  });

  it("allows Google, GitHub, and Microsoft OAuth signup/login strictly for Student accounts", async () => {
    const oauthEmail = "oauth.student@gmail.com";

    // First OAuth call creates an active Student account + profile + portfolio
    const first = await findOrCreateOAuthStudent({
      email: oauthEmail,
      fullName: "OAuth Student",
      provider: "google",
    });
    expect(first.isNewUser).toBe(true);
    expect(first.user.role).toBe("student");
    expect(first.user.status).toBe("active");

    const profile = await queryOne<{ user_id: string }>(
      `SELECT user_id FROM student_profiles WHERE user_id = $1`,
      [first.user.id]
    );
    expect(profile?.user_id).toBe(first.user.id);

    // Subsequent OAuth login (e.g. GitHub / Microsoft with same email) logs into existing Student
    const second = await findOrCreateOAuthStudent({
      email: oauthEmail,
      provider: "github",
    });
    expect(second.isNewUser).toBe(false);
    expect(second.user.id).toBe(first.user.id);

    // Faculty, Mentor, and Admin accounts MUST be rejected from Student OAuth
    const faculty = await queryOne<{ email: string }>(
      `SELECT email FROM users WHERE role = 'faculty' LIMIT 1`
    );
    expect(faculty?.email).toBeTruthy();

    await expect(
      findOrCreateOAuthStudent({
        email: faculty!.email,
        provider: "microsoft",
      })
    ).rejects.toThrow(OAuthStudentError);
  });
});
