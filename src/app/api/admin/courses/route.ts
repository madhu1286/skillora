import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query, queryOne, ensureCourseCurriculumColumns } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit";
import { sendEmail, createNotification } from "@/lib/notifications";
import { slugify } from "@/lib/utils";
import { revalidatePublicPages } from "@/lib/cache";
import { assertMentorAvailableForCourse } from "@/lib/mentors/availability";
import {
  curriculumPayloadSchema,
  saveCourseCurriculum,
} from "@/lib/courses/curriculum";

const createCourseSchema = z.object({
  courseCode: z.string().min(3, "Course code must be at least 3 characters"),
  title: z.string().min(3, "Course title must be at least 3 characters"),
  description: z.string().min(10, "Course description must be at least 10 characters"),
  categoryId: z.string().uuid().optional().nullable(),
  duration: z.string().min(2, "Course duration is required"),
  courseType: z.enum(["skill_program", "certification", "bootcamp", "diploma"]),
  feeAmount: z.number().min(0, "Fee must be 0 or greater"),
  instructorId: z.string().uuid().optional().nullable(),
  subLecturerIds: z.array(z.string().uuid()).optional().default([]),
  mentorId: z.string().uuid().optional().nullable(),
  skillsCovered: z.array(z.string()).default([]),
  learningOutcomes: z.array(z.string()).default([]),
  cameraVerificationRequired: z.boolean().default(true),
  requiresAdminCertApproval: z.boolean().default(false),
  autoPublish: z.boolean().default(true),
  whatsappGroupLink: z.string().optional().nullable(),
}).merge(curriculumPayloadSchema);

export async function POST(req: NextRequest) {
  try {
    const admin = await requireRole(["admin"]);
    await ensureCourseCurriculumColumns();
    const body = await req.json();
    const parsed = createCourseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid course payload" },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.mentorId) {
      const check = await assertMentorAvailableForCourse(d.mentorId, "__new_course__");
      if (!check.allowed) {
        return NextResponse.json({ error: check.reason }, { status: 409 });
      }
    }
    const slug = `${slugify(d.title)}-${Date.now().toString(36).slice(-4)}`;
    const moduleCount = Math.max(d.moduleCount ?? 0, d.modules.length);
    const row = await queryOne<{ id: string }>(
      `INSERT INTO courses (
        course_code, title, slug, description, category_id, duration, module_count, course_type,
        fee_amount, instructor_id, whatsapp_group_link, skills_covered, learning_outcomes,
        camera_verification_required, requires_admin_cert_approval,
        status, is_published, created_by, approved_by
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8,
        $9, $10, $11, $12::jsonb, $13::jsonb,
        $14, $15,
        $16, $17, $18, $18
      ) RETURNING id`,
      [
        d.courseCode.toUpperCase(),
        d.title,
        slug,
        d.description,
        d.categoryId ?? null,
        d.duration,
        moduleCount,
        d.courseType,
        d.feeAmount,
        d.instructorId ?? null,
        d.whatsappGroupLink?.trim() || null,
        JSON.stringify(d.skillsCovered),
        JSON.stringify(d.learningOutcomes),
        d.cameraVerificationRequired,
        d.requiresAdminCertApproval,
        d.autoPublish ? "approved" : "draft",
        d.autoPublish,
        admin.id,
      ]
    );

    if (d.modules.length > 0 || d.finalAssessment || d.finalAssignment || moduleCount > 0) {
      await saveCourseCurriculum(
        row!.id,
        {
          moduleCount,
          modules: d.modules,
          finalAssessment: d.finalAssessment ?? null,
          finalAssignment: d.finalAssignment ?? null,
        },
        admin.id,
        false
      );
    }

    if (d.mentorId) {
      await query(
        `INSERT INTO course_mentors (course_id, mentor_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [row!.id, d.mentorId]
      );
    }

    if (d.subLecturerIds && d.subLecturerIds.length > 0 && d.feeAmount > 0) {
      for (const subId of d.subLecturerIds) {
        if (subId && subId !== d.instructorId) {
          await query(
            `INSERT INTO course_sub_lecturers (course_id, lecturer_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [row!.id, subId]
          );
        }
      }
    }

    await logAudit({
      actorId: admin.id,
      actorRole: admin.role,
      action: "COURSE_CREATED",
      entityType: "course",
      entityId: row!.id,
      details: { title: d.title, courseCode: d.courseCode },
    });

    revalidatePublicPages();

    return NextResponse.json({ id: row!.id, message: "Course created" }, { status: 201 });
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[admin/courses] POST error:", err);
    const pgErr = err as { code?: string; message?: string };
    if (pgErr?.code === "23505") {
      return NextResponse.json(
        { error: "A course with this Course Code already exists." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: pgErr?.message || "Failed to create course" },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireRole(["admin"]);
    const body = await req.json();
    const {
      courseId,
      action,
      feeAmount,
      duration,
      instructorId,
      subLecturerIds,
      prerequisiteCourseId,
      recommendedCourseId,
      relationshipType,
      benefitSummary,
    } = body;

    if (!courseId) {
      return NextResponse.json({ error: "courseId is required" }, { status: 400 });
    }

    if (action === "approve") {
      await query(
        `UPDATE courses SET status = 'approved', is_published = TRUE, approved_by = $1, updated_at = NOW() WHERE id = $2`,
        [admin.id, courseId]
      );
      await logAudit({
        actorId: admin.id,
        actorRole: admin.role,
        action: "COURSE_APPROVED",
        entityType: "course",
        entityId: courseId,
      });
    } else if (action === "reject") {
      await query(
        `UPDATE courses SET status = 'rejected', is_published = FALSE, updated_at = NOW() WHERE id = $1`,
        [courseId]
      );
      await logAudit({
        actorId: admin.id,
        actorRole: admin.role,
        action: "COURSE_REJECTED",
        entityType: "course",
        entityId: courseId,
      });
    } else if (action === "publish" || action === "unpublish") {
      const pub = action === "publish";
      await query(
        `UPDATE courses SET is_published = $1, status = CASE WHEN $1 THEN 'approved' ELSE status END, updated_at = NOW() WHERE id = $2`,
        [pub, courseId]
      );
      await logAudit({
        actorId: admin.id,
        actorRole: admin.role,
        action: pub ? "COURSE_PUBLISHED" : "COURSE_UNPUBLISHED",
        entityType: "course",
        entityId: courseId,
      });
    } else if (action === "update_settings") {
      await query(
        `UPDATE courses
         SET fee_amount = COALESCE($1, fee_amount),
             duration = COALESCE($2, duration),
             instructor_id = COALESCE($3, instructor_id),
             updated_at = NOW()
         WHERE id = $4`,
        [
          feeAmount !== undefined ? Number(feeAmount) : null,
          duration ?? null,
          instructorId ?? null,
          courseId,
        ]
      );
      revalidatePublicPages();
    } else if (action === "update_sub_lecturers") {
      await query(`DELETE FROM course_sub_lecturers WHERE course_id = $1`, [courseId]);
      const list = Array.isArray(subLecturerIds) ? (subLecturerIds as string[]) : [];
      for (const subId of list) {
        if (subId) {
          await query(
            `INSERT INTO course_sub_lecturers (course_id, lecturer_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
            [courseId, subId]
          );
        }
      }
      revalidatePublicPages();
    } else if (action === "add_prerequisite" && prerequisiteCourseId) {
      await query(
        `INSERT INTO course_prerequisites (course_id, prerequisite_course_id)
         VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [courseId, prerequisiteCourseId]
      );
    } else if (action === "add_recommendation" && recommendedCourseId) {
      await query(
        `INSERT INTO course_recommendations (course_id, recommended_course_id, relationship_type, benefit_summary)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (course_id, recommended_course_id, relationship_type)
         DO UPDATE SET benefit_summary = EXCLUDED.benefit_summary`,
        [
          courseId,
          recommendedCourseId,
          relationshipType || "next",
          benefitSummary || "Advance to the next recommended Grindit Up track.",
        ]
      );
    } else if (action === "close_batch") {
      await query(`UPDATE courses SET batch_closed = TRUE, updated_at = NOW() WHERE id = $1`, [
        courseId,
      ]);
      // Send batch completion report to all assigned mentors of this course
      const course = await queryOne<{ title: string }>(
        `SELECT title FROM courses WHERE id = $1`,
        [courseId]
      );
      const certsRes = await query<{
        recipient_name: string;
        certificate_code: string;
        qr_verify_url: string;
      }>(
        `SELECT recipient_name, certificate_code, qr_verify_url
         FROM certificates WHERE course_id = $1 AND status = 'valid'`,
        [courseId]
      );
      const mentorsRes = await query<{ user_id: string; email: string; display_name: string }>(
        `SELECT m.user_id, u.email, m.display_name
         FROM course_mentors cm
         JOIN mentors m ON m.id = cm.mentor_id
         JOIN users u ON u.id = m.user_id
         WHERE cm.course_id = $1`,
        [courseId]
      );
      const listHtml =
        certsRes.rows.length > 0
          ? certsRes.rows
              .map(
                (c) =>
                  `<li><strong>${c.recipient_name}</strong> — ${c.certificate_code} (<a href="${c.qr_verify_url}">Verify</a>)</li>`
              )
              .join("")
          : "<li>No certificates issued in this batch yet.</li>";

      for (const m of mentorsRes.rows) {
        await sendEmail({
          to: m.email,
          subject: `Batch Completion Report: ${course?.title || "Course Batch"}`,
          templateName: "mentor_batch_report",
          html: `<h2>Batch Closed: ${course?.title}</h2><p>Hi ${m.display_name}, here are the issued student certificates for your batch:</p><ul>${listHtml}</ul>`,
        });
        await createNotification({
          userId: m.user_id,
          title: "Batch Completion Report Sent",
          message: `Final certificate report for ${course?.title} (${certsRes.rows.length} certificates) has been emailed.`,
          type: "info",
          linkUrl: "/mentor",
        });
      }
      await query(
        `UPDATE certificates SET batch_report_sent = TRUE WHERE course_id = $1 AND status = 'valid'`,
        [courseId]
      );
      await logAudit({
        actorId: admin.id,
        actorRole: admin.role,
        action: "BATCH_CLOSED_REPORT_SENT",
        entityType: "course",
        entityId: courseId,
        details: { certificatesCount: certsRes.rows.length },
      });
    }

    revalidatePublicPages();

    return NextResponse.json({ message: "Course updated" });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update course" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const admin = await requireRole(["admin"]);
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
    await query(`DELETE FROM courses WHERE id = $1`, [id]);
    await logAudit({
      actorId: admin.id,
      actorRole: admin.role,
      action: "COURSE_DELETED",
      entityType: "course",
      entityId: id,
    });
    revalidatePublicPages();

    return NextResponse.json({ message: "Course deleted" });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete course" }, { status: 500 });
  }
}
