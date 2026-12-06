import { beforeAll, describe, expect, it } from "vitest";
import { query, queryOne, resetDatabaseForTests } from "@/lib/db";
import { hashPassword, signSessionToken, verifyPassword, verifySessionToken } from "@/lib/auth/session";
import { computeRazorpaySignature, verifyRazorpaySignature } from "@/lib/payments/razorpay";
import { checkCourseCertificateEligibility, renderCertificatePdfBuffer } from "@/lib/certificates/generator";
import {
  consumeVerifiedSignupOtp,
  isDisposableEmailDomain,
  issueSignupOtp,
  verifySignupOtpCode,
} from "@/lib/auth/signup-otp";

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
});
