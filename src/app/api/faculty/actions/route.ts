import { NextRequest, NextResponse } from "next/server";
import { ensureCourseCurriculumColumns, query, queryOne } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";
import { createNotification } from "@/lib/notifications";
import { slugify } from "@/lib/utils";
import { revalidatePublicPages } from "@/lib/cache";
import { buildDefaultFinalAssessmentQuestions } from "@/lib/courses/curriculum";

async function assertFacultyCourse(userId: string, role: string, courseId: string) {
  const course = await queryOne<{
    id: string;
    title: string;
    instructor_id: string | null;
    fee_amount: string;
  }>(
    `SELECT id, title, instructor_id, fee_amount::text FROM courses WHERE id = $1`,
    [courseId]
  );
  if (!course) {
    throw new AuthError("Course not found", 404);
  }
  if (parseFloat(course.fee_amount || "0") <= 0) {
    throw new AuthError("Free courses are not managed in the Faculty Portal.", 403);
  }
  if (role === "admin") return course;
  if (course.instructor_id === userId) return course;

  const sub = await queryOne<{ id: string }>(
    `SELECT id FROM course_sub_lecturers WHERE course_id = $1 AND lecturer_id = $2`,
    [courseId, userId]
  );
  if (!sub) {
    throw new AuthError("Forbidden: you can only teach paid courses assigned to you", 403);
  }
  return course;
}

async function resolveOrCreateCourseModule(courseId: string, preferredModuleId?: string | null) {
  if (preferredModuleId) return preferredModuleId;
  const existing = await queryOne<{ id: string }>(
    `SELECT id FROM course_modules WHERE course_id = $1 ORDER BY module_order ASC LIMIT 1`,
    [courseId]
  );
  if (existing) return existing.id;

  const created = await queryOne<{ id: string }>(
    `INSERT INTO course_modules (course_id, week_number, module_order, title, description, introduction)
     VALUES ($1, 1, 1, 'Live Sessions & Shared Notes', 'Live class recordings, shared lecture notes, and resources', 'Live class recordings, shared lecture notes, and resources')
     RETURNING id`,
    [courseId]
  );
  return created!.id;
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole(["faculty", "admin"]);
    await ensureCourseCurriculumColumns();
    const body = await req.json();
    const { action } = body;

    if (action === "create_module") {
      const { courseId, title, description } = body;
      await assertFacultyCourse(user.id, user.role, courseId);
      const maxOrd = await queryOne<{ m: number }>(
        `SELECT COALESCE(MAX(module_order), 0)::int AS m FROM course_modules WHERE course_id = $1`,
        [courseId]
      );
      await query(
        `INSERT INTO course_modules (course_id, module_order, title, description, introduction)
         VALUES ($1, $2, $3, $4, $4)`,
        [courseId, (maxOrd?.m ?? 0) + 1, title, description || ""]
      );
      return NextResponse.json({ message: "Course module created!" }, { status: 201 });
    }

    if (action === "create_lesson") {
      const { moduleId, courseId, title, lessonType, videoUrl, textContent, meetingLink } = body;
      let resolvedModuleId = moduleId;
      let targetCourseId = courseId;
      if (resolvedModuleId) {
        const mod = await queryOne<{ course_id: string }>(
          `SELECT course_id FROM course_modules WHERE id = $1`,
          [resolvedModuleId]
        );
        if (!mod) return NextResponse.json({ error: "Module not found" }, { status: 404 });
        targetCourseId = mod.course_id;
      } else if (targetCourseId) {
        await assertFacultyCourse(user.id, user.role, targetCourseId);
        resolvedModuleId = await resolveOrCreateCourseModule(targetCourseId, null);
      } else {
        return NextResponse.json({ error: "Course or module is required" }, { status: 400 });
      }
      await assertFacultyCourse(user.id, user.role, targetCourseId);

      const maxOrd = await queryOne<{ m: number }>(
        `SELECT COALESCE(MAX(lesson_order), 0)::int AS m FROM lessons WHERE module_id = $1`,
        [resolvedModuleId]
      );
      await query(
        `INSERT INTO lessons (module_id, lesson_order, title, lesson_type, video_url, text_content, meeting_link)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          resolvedModuleId,
          (maxOrd?.m ?? 0) + 1,
          title,
          lessonType || "video",
          videoUrl || null,
          textContent || null,
          meetingLink || null,
        ]
      );
      return NextResponse.json({ message: "Lecture / recorded session published!" }, { status: 201 });
    }

    if (action === "add_material") {
      const { moduleId, courseId, title, fileUrl, materialType } = body;
      await assertFacultyCourse(user.id, user.role, courseId);
      const targetModuleId = await resolveOrCreateCourseModule(courseId, moduleId);
      await query(
        `INSERT INTO learning_materials (module_id, course_id, title, material_type, file_url, uploaded_by)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          targetModuleId,
          courseId,
          title,
          ["pdf", "slides", "code", "notes"].includes(materialType) ? materialType : "notes",
          fileUrl || `/api/materials/sample-guide?topic=${encodeURIComponent(title)}`,
          user.id,
        ]
      );

      const enrolled = await query<{ user_id: string }>(
        `SELECT user_id FROM enrollments WHERE course_id = $1 AND status = 'active'`,
        [courseId]
      );
      for (const st of enrolled.rows) {
        await createNotification({
          userId: st.user_id,
          title: "New Notes Shared",
          message: `Faculty shared new notes: ${title}`,
          type: "info",
          linkUrl: "/student",
        });
      }
      return NextResponse.json({ message: "Notes / study material shared!" }, { status: 201 });
    }

    if (action === "schedule_live_class") {
      const {
        courseId,
        moduleId,
        lecturerId,
        title,
        description,
        scheduledAt,
        durationMinutes,
        meetingLink,
        recordedVideoUrl,
        notesUrl,
        notesTitle,
      } = body;
      const course = await assertFacultyCourse(user.id, user.role, courseId);
      if (!title?.trim() || !scheduledAt) {
        return NextResponse.json(
          { error: "Class title and scheduled date/time are required" },
          { status: 400 }
        );
      }

      const assignedLecturer = lecturerId
        ? await queryOne<{ id: string; full_name: string }>(
            `SELECT id, full_name FROM users WHERE id = $1`,
            [lecturerId]
          )
        : null;
      const resolvedLecturerId = assignedLecturer?.id || user.id;
      const resolvedLecturerName = assignedLecturer?.full_name || user.full_name;
      const status = recordedVideoUrl?.trim() ? "completed" : "scheduled";

      await query(
        `INSERT INTO course_live_classes (
           course_id, module_id, lecturer_id, lecturer_name, title, description,
           scheduled_at, duration_minutes, meeting_link, recorded_video_url,
           notes_url, notes_title, status, created_by
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
        [
          courseId,
          moduleId || null,
          resolvedLecturerId,
          resolvedLecturerName,
          title.trim(),
          description?.trim() || null,
          scheduledAt,
          Number(durationMinutes || 60),
          meetingLink?.trim() || "https://meet.grinditup.edu/live-class",
          recordedVideoUrl?.trim() || null,
          notesUrl?.trim() || null,
          notesTitle?.trim() || (notesUrl ? `${title.trim()} Notes` : null),
          status,
          user.id,
        ]
      );

      if (notesUrl?.trim()) {
        const targetModuleId = await resolveOrCreateCourseModule(courseId, moduleId);
        await query(
          `INSERT INTO learning_materials (module_id, course_id, title, material_type, file_url, uploaded_by)
           VALUES ($1, $2, $3, 'notes', $4, $5)`,
          [targetModuleId, courseId, notesTitle?.trim() || `${title.trim()} Notes`, notesUrl.trim(), user.id]
        );
      }

      const enrolled = await query<{ user_id: string }>(
        `SELECT user_id FROM enrollments WHERE course_id = $1 AND status = 'active'`,
        [courseId]
      );
      for (const st of enrolled.rows) {
        await createNotification({
          userId: st.user_id,
          title: "Live Class Scheduled",
          message: `${title.trim()} for ${course.title} is scheduled with ${resolvedLecturerName}.`,
          type: "info",
          linkUrl: "/student",
        });
      }

      return NextResponse.json({ message: "Live class scheduled!" }, { status: 201 });
    }

    if (action === "upload_live_class_media") {
      const { classId, recordedVideoUrl, notesUrl, notesTitle, status } = body;
      const lc = await queryOne<{
        id: string;
        course_id: string;
        module_id: string | null;
        title: string;
      }>(
        `SELECT id, course_id, module_id, title FROM course_live_classes WHERE id = $1`,
        [classId]
      );
      if (!lc) return NextResponse.json({ error: "Live class not found" }, { status: 404 });
      await assertFacultyCourse(user.id, user.role, lc.course_id);

      const cleanVideo = recordedVideoUrl?.trim() || null;
      const cleanNotes = notesUrl?.trim() || null;
      const cleanNotesTitle = notesTitle?.trim() || (cleanNotes ? `${lc.title} Notes` : null);
      const nextStatus =
        status || (cleanVideo ? "completed" : undefined);

      await query(
        `UPDATE course_live_classes
         SET recorded_video_url = COALESCE($1, recorded_video_url),
             notes_url = COALESCE($2, notes_url),
             notes_title = COALESCE($3, notes_title),
             status = COALESCE($4, status),
             updated_at = NOW()
         WHERE id = $5`,
        [cleanVideo, cleanNotes, cleanNotesTitle, nextStatus ?? null, classId]
      );

      if (cleanNotes) {
        const targetModuleId = await resolveOrCreateCourseModule(lc.course_id, lc.module_id);
        await query(
          `INSERT INTO learning_materials (module_id, course_id, title, material_type, file_url, uploaded_by)
           VALUES ($1, $2, $3, 'notes', $4, $5)`,
          [targetModuleId, lc.course_id, cleanNotesTitle, cleanNotes, user.id]
        );
      }

      if (cleanVideo || cleanNotes) {
        const enrolled = await query<{ user_id: string }>(
          `SELECT user_id FROM enrollments WHERE course_id = $1 AND status = 'active'`,
          [lc.course_id]
        );
        for (const st of enrolled.rows) {
          await createNotification({
            userId: st.user_id,
            title: cleanVideo ? "Live Class Recording Uploaded" : "Class Notes Shared",
            message: `${lc.title} has updated ${cleanVideo && cleanNotes ? "recording & notes" : cleanVideo ? "recorded video" : "notes"} available in your LMS.`,
            type: "success",
            linkUrl: "/student",
          });
        }
      }

      return NextResponse.json({ message: "Live class recording & notes updated!" });
    }

    if (action === "delete_live_class") {
      const { classId } = body;
      const lc = await queryOne<{ course_id: string }>(
        `SELECT course_id FROM course_live_classes WHERE id = $1`,
        [classId]
      );
      if (!lc) return NextResponse.json({ error: "Live class not found" }, { status: 404 });
      await assertFacultyCourse(user.id, user.role, lc.course_id);
      await query(`DELETE FROM course_live_classes WHERE id = $1`, [classId]);
      return NextResponse.json({ message: "Scheduled class removed" });
    }

    if (action === "add_sub_lecturer") {
      const { courseId, lecturerId } = body;
      await assertFacultyCourse(user.id, user.role, courseId);
      if (!lecturerId) {
        return NextResponse.json({ error: "Select a lecturer to add" }, { status: 400 });
      }
      await query(
        `INSERT INTO course_sub_lecturers (course_id, lecturer_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [courseId, lecturerId]
      );
      return NextResponse.json({ message: "Sub-lecturer added to paid course!" });
    }

    if (action === "remove_sub_lecturer") {
      const { courseId, lecturerId } = body;
      await assertFacultyCourse(user.id, user.role, courseId);
      await query(
        `DELETE FROM course_sub_lecturers WHERE course_id = $1 AND lecturer_id = $2`,
        [courseId, lecturerId]
      );
      return NextResponse.json({ message: "Sub-lecturer removed" });
    }

    if (action === "schedule_final_test") {
      const { courseId, title, description, scheduledDate, passPercentage, durationMinutes } = body;
      const course = await assertFacultyCourse(user.id, user.role, courseId);
      if (!scheduledDate) {
        return NextResponse.json(
          { error: "Please select a specific test date." },
          { status: 400 }
        );
      }

      const normalizedScheduledAt =
        String(scheduledDate).length === 10 ? `${scheduledDate}T00:00:00` : String(scheduledDate);
      const minPass = Math.max(40, Math.min(100, Number(passPercentage || 40)));
      const testTitle = title?.trim() || `${course.title} — Final Certification Test`;
      const dur = Math.max(10, Number(durationMinutes || 45));

      const existing = await queryOne<{ id: string }>(
        `SELECT id FROM main_examinations WHERE course_id = $1 AND is_final_exam = TRUE ORDER BY created_at DESC LIMIT 1`,
        [courseId]
      );

      let examId = existing?.id;
      if (examId) {
        await query(
          `UPDATE main_examinations
           SET title = $1,
               description = $2,
               pass_percentage = $3,
               duration_minutes = $4,
               scheduled_at = $5,
               updated_at = NOW()
           WHERE id = $6`,
          [
            testTitle,
            description?.trim() || `Scheduled course completion test (${minPass}% minimum required to pass).`,
            minPass,
            dur,
            normalizedScheduledAt,
            examId,
          ]
        );
      } else {
        const inserted = await queryOne<{ id: string }>(
          `INSERT INTO main_examinations (
             course_id, title, description, is_final_exam, question_count,
             duration_minutes, pass_percentage, max_attempts, camera_required, scheduled_at
           ) VALUES ($1, $2, $3, TRUE, 15, $4, $5, 5, FALSE, $6)
           RETURNING id`,
          [
            courseId,
            testTitle,
            description?.trim() || `Scheduled course completion test (${minPass}% minimum required to pass).`,
            dur,
            minPass,
            normalizedScheduledAt,
          ]
        );
        examId = inserted!.id;
      }

      const qCountRow = await queryOne<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM questions WHERE exam_id = $1`,
        [examId]
      );
      if ((qCountRow?.cnt ?? 0) === 0) {
        const topicsRes = await query<{ title: string; week_number: number | null }>(
          `SELECT title, week_number FROM course_modules WHERE course_id = $1 ORDER BY module_order ASC`,
          [courseId]
        );
        const generated = buildDefaultFinalAssessmentQuestions(
          course.title,
          15,
          "mixed",
          topicsRes.rows.map((t) => ({
            title: t.title,
            weekNumber: t.week_number ?? undefined,
          }))
        );
        for (const q of generated) {
          await query(
            `INSERT INTO questions (
               exam_id, difficulty, question_type, question_text, options,
               correct_option_index, programming_language, starter_code,
               expected_keywords, reference_answer, explanation
             ) VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9::jsonb, $10, $11)`,
            [
              examId,
              q.difficulty,
              q.questionType,
              q.questionText,
              JSON.stringify(q.options),
              q.correctOptionIndex,
              q.programmingLanguage ?? null,
              q.starterCode ?? null,
              JSON.stringify(q.expectedKeywords),
              q.referenceAnswer ?? null,
              q.explanation,
            ]
          );
        }
      }

      const enrolled = await query<{ user_id: string }>(
        `SELECT user_id FROM enrollments WHERE course_id = $1 AND status = 'active'`,
        [courseId]
      );
      for (const st of enrolled.rows) {
        await createNotification({
          userId: st.user_id,
          title: "Final Course Test Scheduled",
          message: `${testTitle} is scheduled for ${new Date(normalizedScheduledAt).toLocaleDateString()} (Minimum ${minPass}% to complete the course).`,
          type: "info",
          linkUrl: "/student",
        });
      }

      return NextResponse.json({
        message: `Final test scheduled (${minPass}% minimum pass)!`,
      });
    }

    if (action === "create_assignment") {
      const { courseId, title, description, dueDate } = body;
      await assertFacultyCourse(user.id, user.role, courseId);
      await query(
        `INSERT INTO assignments (course_id, title, description, due_date, created_by)
         VALUES ($1, $2, $3, $4, $5)`,
        [courseId, title, description, dueDate || null, user.id]
      );
      const enrolled = await query<{ user_id: string }>(
        `SELECT user_id FROM enrollments WHERE course_id = $1 AND status = 'active'`,
        [courseId]
      );
      for (const st of enrolled.rows) {
        await createNotification({
          userId: st.user_id,
          title: "New Assignment Posted",
          message: `Faculty posted a new assignment: ${title}`,
          type: "info",
          linkUrl: "/student",
        });
      }
      return NextResponse.json({ message: "Assignment published!" }, { status: 201 });
    }

    if (action === "create_workshop") {
      const { title, description, workshopDate, durationMinutes, mode, meetingLink } = body;
      const slug = `${slugify(title)}-${Date.now().toString(36).slice(-4)}`;
      await query(
        `INSERT INTO workshops (title, slug, description, speaker_name, speaker_role, workshop_date, duration_minutes, mode, meeting_link, created_by)
         VALUES ($1, $2, $3, $4, 'Faculty Instructor', $5, $6, $7, $8, $9)`,
        [
          title,
          slug,
          description || title,
          user.full_name,
          workshopDate,
          Number(durationMinutes || 90),
          mode || "online",
          meetingLink || "https://meet.grinditup.edu/workshop-live",
          user.id,
        ]
      );
      revalidatePublicPages();
      return NextResponse.json({ message: "Workshop scheduled!" }, { status: 201 });
    }

    if (action === "mark_workshop_attendance") {
      const { registrationId, attendanceStatus } = body;
      await query(
        `UPDATE workshop_registrations SET attendance_status = $1 WHERE id = $2`,
        [attendanceStatus, registrationId]
      );
      return NextResponse.json({ message: "Workshop attendance updated!" });
    }

    if (action === "review_intern_project") {
      const { enrollmentId, mentorFeedback, progressPercent, status } = body;
      await query(
        `UPDATE internship_enrollments
         SET mentor_feedback = $1, progress_percent = COALESCE($2, progress_percent),
             status = COALESCE($3, status),
             completed_at = CASE WHEN $3 = 'completed' THEN NOW() ELSE completed_at END
         WHERE id = $4`,
        [mentorFeedback, progressPercent ? Number(progressPercent) : null, status || null, enrollmentId]
      );
      return NextResponse.json({ message: "Internship project feedback saved!" });
    }

    return NextResponse.json({ error: "Unknown faculty action" }, { status: 400 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Faculty action error:", err);
    return NextResponse.json({ error: "Faculty action failed" }, { status: 500 });
  }
}
