import { z } from "zod";
import { ensureCourseCurriculumColumns, query, queryOne } from "@/lib/db";

export const quizQuestionInputSchema = z.object({
  id: z.string().uuid().optional(),
  questionType: z.enum(["quiz", "text", "programming"]).default("quiz"),
  questionText: z.string().min(3),
  options: z.array(z.string()).default([]),
  correctOptionIndex: z.number().int().min(0).max(3).default(0),
  programmingLanguage: z.string().optional().nullable(),
  starterCode: z.string().optional().nullable(),
  expectedKeywords: z.array(z.string()).default([]),
  referenceAnswer: z.string().optional().nullable(),
  explanation: z.string().default("Review the course lessons for this concept."),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
});

export const submoduleInputSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().min(2, "Submodule heading/title is required"),
  lessonType: z.enum(["reading", "video", "file"]),
  textContent: z.string().optional().nullable(),
  videoUrl: z.string().optional().nullable(),
  fileUrl: z.string().optional().nullable(),
  durationMinutes: z.number().int().min(1).max(600).default(15),
});

export const moduleAssignmentInputSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().min(2),
  description: z.string().min(5),
  attachmentUrl: z.string().optional().nullable(),
  maxScore: z.number().min(1).max(1000).default(100),
});

export const moduleQuizInputSchema = z.object({
  id: z.string().uuid().optional(),
  title: z.string().min(2),
  description: z.string().optional().nullable(),
  passPercentage: z.number().min(40).max(100).default(75),
  durationMinutes: z.number().int().min(5).max(180).default(20),
  questions: z.array(quizQuestionInputSchema).default([]),
});

export const moduleInputSchema = z.object({
  id: z.string().uuid().optional(),
  weekNumber: z.number().int().min(1).max(52).optional(),
  title: z.string().min(2, "Module title is required"),
  description: z.string().default(""),
  durationMinutes: z.number().int().min(5).max(1200).default(45),
  submodules: z.array(submoduleInputSchema).default([]),
  quiz: moduleQuizInputSchema.optional().nullable(),
  assignment: moduleAssignmentInputSchema.optional().nullable(),
});

export const curriculumPayloadSchema = z.object({
  weekCount: z.number().int().min(0).max(26).optional(),
  moduleCount: z.number().int().min(0).max(50).optional(),
  modules: z.array(moduleInputSchema).default([]),
  finalAssessment: moduleQuizInputSchema.optional().nullable(),
  finalAssignment: moduleAssignmentInputSchema.optional().nullable(),
});

export type CurriculumPayload = z.infer<typeof curriculumPayloadSchema>;

/**
 * Generates placeholder 10 quiz questions for a module when an admin wants a quick starter template.
 */
export function buildDefaultModuleQuizQuestions(moduleTitle: string): z.infer<typeof quizQuestionInputSchema>[] {
  return Array.from({ length: 10 }, (_, idx) => ({
    questionType: "quiz" as const,
    questionText: `${moduleTitle} — Check ${idx + 1}: Which practice best demonstrates mastery of this module topic?`,
    options: [
      `Follow the core workflow covered in ${moduleTitle}`,
      "Skip validation and deploy directly without review",
      "Hardcode environment secrets in client files",
      "Ignore error handling and edge cases",
    ],
    correctOptionIndex: 0,
    expectedKeywords: [],
    explanation: `Reviewing and applying the core ${moduleTitle} workflow ensures reliable results.`,
    difficulty: idx < 4 ? "easy" : idx < 8 ? "medium" : "hard",
  }));
}

/**
 * Generates 20 (or 15-20) final assessment questions drawn directly from the topics across all course modules.
 */
export function buildDefaultFinalAssessmentQuestions(
  courseTitle: string,
  count = 20,
  mode: "quiz" | "text" | "programming" | "mixed" = "quiz",
  moduleTopics: Array<{ title: string; weekNumber?: number }> = []
): z.infer<typeof quizQuestionInputSchema>[] {
  const safeCount = Math.max(15, Math.min(20, count));
  const topics =
    moduleTopics.length > 0
      ? moduleTopics
      : [{ title: `${courseTitle} Core Architecture`, weekNumber: 1 }];

  return Array.from({ length: safeCount }, (_, idx) => {
    const topic = topics[idx % topics.length];
    const weekLabel = topic.weekNumber ? `Week ${topic.weekNumber}` : `Topic ${(idx % topics.length) + 1}`;
    const qType: "quiz" | "text" | "programming" =
      mode === "mixed"
        ? idx % 3 === 0
          ? "quiz"
          : idx % 3 === 1
            ? "text"
            : "programming"
        : mode;

    if (qType === "programming") {
      return {
        questionType: "programming" as const,
        questionText: `${weekLabel} (${topic.title}) — Q${idx + 1}: Write a function implementing a core ${topic.title} check with proper validation and clean return value.`,
        options: [],
        correctOptionIndex: 0,
        programmingLanguage: "javascript",
        starterCode: `function applyTopicConcept(input) {\n  // Apply ${topic.title} concepts\n  return input;\n}`,
        expectedKeywords: ["function", "return"],
        referenceAnswer: `function applyTopicConcept(input) {\n  if (!input) return null;\n  return input;\n}`,
        explanation: `Applies key engineering principles from ${topic.title} (${weekLabel}).`,
        difficulty: idx < 6 ? "easy" : idx < 14 ? "medium" : "hard",
      };
    }

    if (qType === "text") {
      return {
        questionType: "text" as const,
        questionText: `${weekLabel} (${topic.title}) — Q${idx + 1}: Explain how the core concept in ${topic.title} works and how you validate edge cases in practice.`,
        options: [],
        correctOptionIndex: 0,
        expectedKeywords: ["validation", "design", "concept"],
        referenceAnswer: `Explain the workflow, trade-offs, and validation steps taught in ${topic.title}.`,
        explanation: `Tests practical comprehension of ${topic.title} from ${weekLabel}.`,
        difficulty: idx < 6 ? "easy" : idx < 14 ? "medium" : "hard",
      };
    }

    return {
      questionType: "quiz" as const,
      questionText: `Final Concept ${idx + 1} (${weekLabel} • ${topic.title}): Which practice reflects the core principle taught in ${topic.title}?`,
      options: [
        `Apply the validated architecture and workflow from ${topic.title}`,
        "Bypass edge-case validation and deploy directly without testing",
        "Expose internal credentials and skip structured checks",
        "Ignore modular design and error handling",
      ],
      correctOptionIndex: 0,
      expectedKeywords: [],
      explanation: `Review ${topic.title} (${weekLabel}) for this core concept.`,
      difficulty: idx < 6 ? "easy" : idx < 14 ? "medium" : "hard",
    };
  });
}

export async function getCourseCurriculum(courseId: string) {
  await ensureCourseCurriculumColumns();
  const course = await queryOne<{
    id: string;
    title: string;
    course_code: string;
    module_count: number;
  }>(`SELECT id, title, course_code, module_count FROM courses WHERE id = $1`, [courseId]);

  if (!course) return null;

  const [modulesRes, lessonsRes, examsRes, assignmentsRes] = await Promise.all([
    query<{
      id: string;
      week_number: number | null;
      module_order: number;
      title: string;
      description: string | null;
      estimated_minutes: number;
    }>(
      `SELECT id, week_number, module_order, title, description, estimated_minutes
       FROM course_modules
       WHERE course_id = $1
       ORDER BY module_order ASC`,
      [courseId]
    ),
    query<{
      id: string;
      module_id: string;
      lesson_order: number;
      title: string;
      lesson_type: string;
      video_url: string | null;
      file_url: string | null;
      text_content: string | null;
      duration_minutes: number;
    }>(
      `SELECT l.id, l.module_id, l.lesson_order, l.title, l.lesson_type,
              l.video_url, l.file_url, l.text_content, l.duration_minutes
       FROM lessons l
       JOIN course_modules m ON m.id = l.module_id
       WHERE m.course_id = $1
       ORDER BY m.module_order ASC, l.lesson_order ASC`,
      [courseId]
    ),
    query<{
      id: string;
      module_id: string | null;
      title: string;
      description: string | null;
      is_final_exam: boolean;
      pass_percentage: string;
      duration_minutes: number;
    }>(
      `SELECT id, module_id, title, description, is_final_exam, pass_percentage::text, duration_minutes
       FROM main_examinations
       WHERE course_id = $1
       ORDER BY is_final_exam ASC, created_at ASC`,
      [courseId]
    ),
    query<{
      id: string;
      module_id: string | null;
      title: string;
      description: string;
      attachment_url: string | null;
      max_score: string;
    }>(
      `SELECT id, module_id, title, description, attachment_url, max_score::text
       FROM assignments
       WHERE course_id = $1
       ORDER BY CASE WHEN module_id IS NULL THEN 1 ELSE 0 END ASC, created_at ASC`,
      [courseId]
    ),
  ]);

  const examIds = examsRes.rows.map((e) => e.id);
  const questionsRes =
    examIds.length > 0
      ? await query<{
          id: string;
          exam_id: string;
          difficulty: "easy" | "medium" | "hard";
          question_type: string | null;
          question_text: string;
          options: string[] | string;
          correct_option_index: number;
          programming_language: string | null;
          starter_code: string | null;
          expected_keywords: string[] | string | null;
          reference_answer: string | null;
          explanation: string;
        }>(
          `SELECT id, exam_id, difficulty, COALESCE(question_type, 'quiz') AS question_type,
                  question_text, options, correct_option_index,
                  programming_language, starter_code, expected_keywords, reference_answer, explanation
           FROM questions
           WHERE exam_id = ANY($1::uuid[])
           ORDER BY created_at ASC`,
          [examIds]
        )
      : { rows: [] };

  const modules = modulesRes.rows.map((m) => {
    const submodules = lessonsRes.rows
      .filter((l) => l.module_id === m.id)
      .map((l) => ({
        id: l.id,
        title: l.title,
        lessonType: (l.lesson_type === "video" || l.lesson_type === "file" ? l.lesson_type : "reading") as
          | "reading"
          | "video"
          | "file",
        textContent: l.text_content || "",
        videoUrl: l.video_url || "",
        fileUrl: l.file_url || "",
        durationMinutes: l.duration_minutes || 15,
      }));

    const exam = examsRes.rows.find((e) => e.module_id === m.id && !e.is_final_exam);
    const quiz = exam
      ? {
          id: exam.id,
          title: exam.title,
          description: exam.description || "",
          passPercentage: Number(exam.pass_percentage || 75),
          durationMinutes: exam.duration_minutes || 20,
          questions: questionsRes.rows
            .filter((q) => q.exam_id === exam.id)
            .map((q) => ({
              id: q.id,
              questionType: (q.question_type || "quiz") as "quiz" | "text" | "programming",
              questionText: q.question_text,
              options: Array.isArray(q.options) ? q.options : JSON.parse(String(q.options || "[]")),
              correctOptionIndex: q.correct_option_index,
              programmingLanguage: q.programming_language || "javascript",
              starterCode: q.starter_code || "",
              expectedKeywords: Array.isArray(q.expected_keywords)
                ? q.expected_keywords
                : JSON.parse(String(q.expected_keywords || "[]")),
              referenceAnswer: q.reference_answer || "",
              explanation: q.explanation,
              difficulty: q.difficulty,
            })),
        }
      : null;

    const assign = assignmentsRes.rows.find((a) => a.module_id === m.id);
    const assignment = assign
      ? {
          id: assign.id,
          title: assign.title,
          description: assign.description,
          attachmentUrl: assign.attachment_url || "",
          maxScore: Number(assign.max_score || 100),
        }
      : null;

    return {
      id: m.id,
      weekNumber: m.week_number ?? Math.ceil(m.module_order / 2),
      title: m.title,
      description: m.description || "",
      durationMinutes: m.estimated_minutes || 45,
      submodules,
      quiz,
      assignment,
    };
  });

  const finalAssignRow = assignmentsRes.rows.find((a) => a.module_id === null);
  const finalExamRow = examsRes.rows.find((e) => e.is_final_exam);

  return {
    courseId: course.id,
    courseTitle: course.title,
    courseCode: course.course_code,
    moduleCount: Math.max(course.module_count || 0, modules.length),
    modules,
    finalAssessment: finalExamRow
      ? {
          id: finalExamRow.id,
          title: finalExamRow.title,
          description: finalExamRow.description || "",
          passPercentage: Number(finalExamRow.pass_percentage || 75),
          durationMinutes: finalExamRow.duration_minutes || 45,
          questions: questionsRes.rows
            .filter((q) => q.exam_id === finalExamRow.id)
            .map((q) => ({
              id: q.id,
              questionType: (q.question_type || "quiz") as "quiz" | "text" | "programming",
              questionText: q.question_text,
              options: Array.isArray(q.options) ? q.options : JSON.parse(String(q.options || "[]")),
              correctOptionIndex: q.correct_option_index,
              programmingLanguage: q.programming_language || "javascript",
              starterCode: q.starter_code || "",
              expectedKeywords: Array.isArray(q.expected_keywords)
                ? q.expected_keywords
                : JSON.parse(String(q.expected_keywords || "[]")),
              referenceAnswer: q.reference_answer || "",
              explanation: q.explanation,
              difficulty: q.difficulty,
            })),
        }
      : null,
    finalAssignment: finalAssignRow
      ? {
          id: finalAssignRow.id,
          title: finalAssignRow.title,
          description: finalAssignRow.description,
          attachmentUrl: finalAssignRow.attachment_url || "",
          maxScore: Number(finalAssignRow.max_score || 100),
        }
      : null,
  };
}

async function replaceExamQuestions(
  examId: string,
  questions: z.infer<typeof quizQuestionInputSchema>[]
) {
  const keptQuestionIds: string[] = [];

  for (const q of questions) {
    let savedId: string | undefined;

    if (q.id) {
      const updated = await queryOne<{ id: string }>(
        `UPDATE questions
         SET difficulty = $1,
             question_type = $2,
             question_text = $3,
             options = $4::jsonb,
             correct_option_index = $5,
             programming_language = $6,
             starter_code = $7,
             expected_keywords = $8::jsonb,
             reference_answer = $9,
             explanation = $10
         WHERE id = $11 AND exam_id = $12
         RETURNING id`,
        [
          q.difficulty,
          q.questionType || "quiz",
          q.questionText,
          JSON.stringify(q.options || []),
          q.correctOptionIndex ?? 0,
          q.programmingLanguage || null,
          q.starterCode || null,
          JSON.stringify(q.expectedKeywords || []),
          q.referenceAnswer || null,
          q.explanation || "Review course content for details.",
          q.id,
          examId,
        ]
      );
      savedId = updated?.id;
    }

    if (!savedId) {
      const inserted = await queryOne<{ id: string }>(
        `INSERT INTO questions (
           exam_id, difficulty, question_type, question_text, options,
           correct_option_index, programming_language, starter_code,
           expected_keywords, reference_answer, explanation
         ) VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9::jsonb, $10, $11)
         RETURNING id`,
        [
          examId,
          q.difficulty,
          q.questionType || "quiz",
          q.questionText,
          JSON.stringify(q.options || []),
          q.correctOptionIndex ?? 0,
          q.programmingLanguage || null,
          q.starterCode || null,
          JSON.stringify(q.expectedKeywords || []),
          q.referenceAnswer || null,
          q.explanation || "Review course content for details.",
        ]
      );
      savedId = inserted!.id;
    }

    keptQuestionIds.push(savedId);
  }

  if (keptQuestionIds.length > 0) {
    await query(
      `DELETE FROM questions WHERE exam_id = $1 AND NOT (id = ANY($2::uuid[]))`,
      [examId, keptQuestionIds]
    );
  } else {
    await query(`DELETE FROM questions WHERE exam_id = $1`, [examId]);
  }
}

/**
 * Saves structured modules, submodules, 10-question module quizzes, module assignments,
 * and the final course assignment while preserving IDs for existing rows when supplied.
 */
export async function saveCourseCurriculum(
  courseId: string,
  payload: CurriculumPayload,
  actorId: string,
  replaceMissing = false
) {
  await ensureCourseCurriculumColumns();
  const effectiveModuleCount = Math.max(payload.moduleCount ?? 0, payload.modules.length);
  await query(`UPDATE courses SET module_count = $1, updated_at = NOW() WHERE id = $2`, [
    effectiveModuleCount,
    courseId,
  ]);

  const keptModuleIds: string[] = [];

  for (let mIdx = 0; mIdx < payload.modules.length; mIdx++) {
    const mod = payload.modules[mIdx];
    const moduleOrder = mIdx + 1;
    const weekNumber = mod.weekNumber ?? Math.ceil(moduleOrder / 2);
    let moduleId: string | undefined;

    if (mod.id) {
      const existing = await queryOne<{ id: string }>(
        `UPDATE course_modules
         SET week_number = $1, module_order = $2, title = $3, description = $4, estimated_minutes = $5, updated_at = NOW()
         WHERE id = $6 AND course_id = $7
         RETURNING id`,
        [weekNumber, moduleOrder, mod.title, mod.description || "", mod.durationMinutes || 45, mod.id, courseId]
      );
      moduleId = existing?.id;
    }

    if (!moduleId) {
      const byOrder = await queryOne<{ id: string }>(
        `SELECT id FROM course_modules WHERE course_id = $1 AND module_order = $2`,
        [courseId, moduleOrder]
      );
      if (byOrder) {
        await query(
          `UPDATE course_modules
           SET week_number = $1, title = $2, description = $3, estimated_minutes = $4, updated_at = NOW()
           WHERE id = $5`,
          [weekNumber, mod.title, mod.description || "", mod.durationMinutes || 45, byOrder.id]
        );
        moduleId = byOrder.id;
      } else {
        const inserted = await queryOne<{ id: string }>(
          `INSERT INTO course_modules (course_id, week_number, module_order, title, description, estimated_minutes)
           VALUES ($1, $2, $3, $4, $5, $6)
           RETURNING id`,
          [courseId, weekNumber, moduleOrder, mod.title, mod.description || "", mod.durationMinutes || 45]
        );
        moduleId = inserted!.id;
      }
    }

    keptModuleIds.push(moduleId);

    // Clear lesson_order uniqueness collisions cleanly before saving lessons
    const keptLessonIds: string[] = [];
    for (let lIdx = 0; lIdx < mod.submodules.length; lIdx++) {
      const sub = mod.submodules[lIdx];
      const lessonOrder = lIdx + 1;
      const tempOrder = 10000 + lIdx;
      let lessonId: string | undefined;

      if (sub.id) {
        const updated = await queryOne<{ id: string }>(
          `UPDATE lessons
           SET lesson_order = $1, title = $2, lesson_type = $3, video_url = $4, file_url = $5,
               text_content = $6, duration_minutes = $7, updated_at = NOW()
           WHERE id = $8 AND module_id = $9
           RETURNING id`,
          [
            tempOrder,
            sub.title,
            sub.lessonType,
            sub.videoUrl || null,
            sub.fileUrl || null,
            sub.textContent || null,
            sub.durationMinutes || 15,
            sub.id,
            moduleId,
          ]
        );
        lessonId = updated?.id;
      }

      if (!lessonId) {
        const inserted = await queryOne<{ id: string }>(
          `INSERT INTO lessons (module_id, lesson_order, title, lesson_type, video_url, file_url, text_content, duration_minutes)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           RETURNING id`,
          [
            moduleId,
            tempOrder,
            sub.title,
            sub.lessonType,
            sub.videoUrl || null,
            sub.fileUrl || null,
            sub.textContent || null,
            sub.durationMinutes || 15,
          ]
        );
        lessonId = inserted!.id;
      }
      keptLessonIds.push(lessonId);
    }

    if (replaceMissing) {
      if (keptLessonIds.length > 0) {
        await query(
          `DELETE FROM lessons WHERE module_id = $1 AND NOT (id = ANY($2::uuid[]))`,
          [moduleId, keptLessonIds]
        );
      } else {
        await query(`DELETE FROM lessons WHERE module_id = $1`, [moduleId]);
      }
    }

    // Normalize final lesson_order 1..N
    for (let lIdx = 0; lIdx < keptLessonIds.length; lIdx++) {
      await query(`UPDATE lessons SET lesson_order = $1 WHERE id = $2`, [lIdx + 1, keptLessonIds[lIdx]]);
    }

    // Save Module 10-question Quiz
    if (mod.quiz && mod.quiz.questions.length > 0) {
      let examId: string | undefined;
      if (mod.quiz.id) {
        const updatedExam = await queryOne<{ id: string }>(
          `UPDATE main_examinations
           SET title = $1, description = $2, question_count = $3, duration_minutes = $4,
               pass_percentage = $5, updated_at = NOW()
           WHERE id = $6 AND module_id = $7 AND course_id = $8
           RETURNING id`,
          [
            mod.quiz.title,
            mod.quiz.description || `10-question assessment for ${mod.title}`,
            mod.quiz.questions.length,
            mod.quiz.durationMinutes || 20,
            mod.quiz.passPercentage || 75,
            mod.quiz.id,
            moduleId,
            courseId,
          ]
        );
        examId = updatedExam?.id;
      }

      if (!examId) {
        const existingExam = await queryOne<{ id: string }>(
          `SELECT id FROM main_examinations WHERE module_id = $1 AND course_id = $2 AND is_final_exam = FALSE`,
          [moduleId, courseId]
        );
        if (existingExam) {
          await query(
            `UPDATE main_examinations
             SET title = $1, description = $2, question_count = $3, duration_minutes = $4,
                 pass_percentage = $5, updated_at = NOW()
             WHERE id = $6`,
            [
              mod.quiz.title,
              mod.quiz.description || `10-question assessment for ${mod.title}`,
              mod.quiz.questions.length,
              mod.quiz.durationMinutes || 20,
              mod.quiz.passPercentage || 75,
              existingExam.id,
            ]
          );
          examId = existingExam.id;
        } else {
          const insertedExam = await queryOne<{ id: string }>(
            `INSERT INTO main_examinations (
              module_id, course_id, title, description, is_final_exam, question_count, duration_minutes, pass_percentage
             ) VALUES ($1, $2, $3, $4, FALSE, $5, $6, $7)
             RETURNING id`,
            [
              moduleId,
              courseId,
              mod.quiz.title,
              mod.quiz.description || `10-question assessment for ${mod.title}`,
              mod.quiz.questions.length,
              mod.quiz.durationMinutes || 20,
              mod.quiz.passPercentage || 75,
            ]
          );
          examId = insertedExam!.id;
        }
      }

      await replaceExamQuestions(examId, mod.quiz.questions);
    } else if (replaceMissing) {
      await query(
        `DELETE FROM main_examinations WHERE module_id = $1 AND course_id = $2 AND is_final_exam = FALSE`,
        [moduleId, courseId]
      );
    }

    // Save Module Assignment
    if (mod.assignment) {
      let assignId: string | undefined;
      if (mod.assignment.id) {
        const updatedAssign = await queryOne<{ id: string }>(
          `UPDATE assignments
           SET title = $1, description = $2, attachment_url = $3, max_score = $4, updated_at = NOW()
           WHERE id = $5 AND module_id = $6 AND course_id = $7
           RETURNING id`,
          [
            mod.assignment.title,
            mod.assignment.description,
            mod.assignment.attachmentUrl || null,
            mod.assignment.maxScore || 100,
            mod.assignment.id,
            moduleId,
            courseId,
          ]
        );
        assignId = updatedAssign?.id;
      }

      if (!assignId) {
        const existingAssign = await queryOne<{ id: string }>(
          `SELECT id FROM assignments WHERE module_id = $1 AND course_id = $2`,
          [moduleId, courseId]
        );
        if (existingAssign) {
          await query(
            `UPDATE assignments
             SET title = $1, description = $2, attachment_url = $3, max_score = $4, updated_at = NOW()
             WHERE id = $5`,
            [
              mod.assignment.title,
              mod.assignment.description,
              mod.assignment.attachmentUrl || null,
              mod.assignment.maxScore || 100,
              existingAssign.id,
            ]
          );
        } else {
          await query(
            `INSERT INTO assignments (course_id, module_id, title, description, attachment_url, max_score, created_by)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
              courseId,
              moduleId,
              mod.assignment.title,
              mod.assignment.description,
              mod.assignment.attachmentUrl || null,
              mod.assignment.maxScore || 100,
              actorId,
            ]
          );
        }
      }
    } else if (replaceMissing) {
      await query(`DELETE FROM assignments WHERE module_id = $1 AND course_id = $2`, [moduleId, courseId]);
    }
  }

  if (replaceMissing) {
    if (keptModuleIds.length > 0) {
      await query(
        `DELETE FROM assignments WHERE course_id = $1 AND module_id IS NOT NULL AND NOT (module_id = ANY($2::uuid[]))`,
        [courseId, keptModuleIds]
      );
      await query(
        `DELETE FROM course_modules WHERE course_id = $1 AND NOT (id = ANY($2::uuid[]))`,
        [courseId, keptModuleIds]
      );
    } else {
      await query(`DELETE FROM assignments WHERE course_id = $1 AND module_id IS NOT NULL`, [courseId]);
      await query(`DELETE FROM course_modules WHERE course_id = $1`, [courseId]);
    }
  }

  // Save Course-Wide Final Assessment (15-20 questions: quiz, text, or programming; 75% pass bar)
  if (payload.finalAssessment && payload.finalAssessment.questions.length > 0) {
    let finalExamId: string | undefined;
    if (payload.finalAssessment.id) {
      const updatedFinalExam = await queryOne<{ id: string }>(
        `UPDATE main_examinations
         SET title = $1, description = $2, question_count = $3, duration_minutes = $4,
             pass_percentage = $5, updated_at = NOW()
         WHERE id = $6 AND course_id = $7 AND is_final_exam = TRUE
         RETURNING id`,
        [
          payload.finalAssessment.title,
          payload.finalAssessment.description ||
            "Comprehensive 15-20 question final assessment (75% passing score required for certificate).",
          payload.finalAssessment.questions.length,
          payload.finalAssessment.durationMinutes || 45,
          payload.finalAssessment.passPercentage || 75,
          payload.finalAssessment.id,
          courseId,
        ]
      );
      finalExamId = updatedFinalExam?.id;
    }

    if (!finalExamId) {
      const existingFinalExam = await queryOne<{ id: string }>(
        `SELECT id FROM main_examinations WHERE course_id = $1 AND is_final_exam = TRUE LIMIT 1`,
        [courseId]
      );
      if (existingFinalExam) {
        await query(
          `UPDATE main_examinations
           SET title = $1, description = $2, question_count = $3, duration_minutes = $4,
               pass_percentage = $5, updated_at = NOW()
           WHERE id = $6`,
          [
            payload.finalAssessment.title,
            payload.finalAssessment.description ||
              "Comprehensive 15-20 question final assessment (75% passing score required for certificate).",
            payload.finalAssessment.questions.length,
            payload.finalAssessment.durationMinutes || 45,
            payload.finalAssessment.passPercentage || 75,
            existingFinalExam.id,
          ]
        );
        finalExamId = existingFinalExam.id;
      } else {
        const insertedFinalExam = await queryOne<{ id: string }>(
          `INSERT INTO main_examinations (
             module_id, course_id, title, description, is_final_exam,
             question_count, duration_minutes, pass_percentage
           ) VALUES (NULL, $1, $2, $3, TRUE, $4, $5, $6)
           RETURNING id`,
          [
            courseId,
            payload.finalAssessment.title,
            payload.finalAssessment.description ||
              "Comprehensive 15-20 question final assessment (75% passing score required for certificate).",
            payload.finalAssessment.questions.length,
            payload.finalAssessment.durationMinutes || 45,
            payload.finalAssessment.passPercentage || 75,
          ]
        );
        finalExamId = insertedFinalExam!.id;
      }
    }

    await replaceExamQuestions(finalExamId, payload.finalAssessment.questions);
    // Avoid showing duplicate empty final assignments if this course uses the graded Final Assessment
    if (replaceMissing && !payload.finalAssignment) {
      await query(`DELETE FROM assignments WHERE course_id = $1 AND module_id IS NULL`, [courseId]);
    }
  } else if (replaceMissing) {
    await query(`DELETE FROM main_examinations WHERE course_id = $1 AND is_final_exam = TRUE`, [
      courseId,
    ]);
  }

  // Save Final Course Assignment (module_id IS NULL) if explicitly provided
  if (payload.finalAssignment) {
    let finalId: string | undefined;
    if (payload.finalAssignment.id) {
      const updated = await queryOne<{ id: string }>(
        `UPDATE assignments
         SET title = $1, description = $2, attachment_url = $3, max_score = $4, updated_at = NOW()
         WHERE id = $5 AND course_id = $6 AND module_id IS NULL
         RETURNING id`,
        [
          payload.finalAssignment.title,
          payload.finalAssignment.description,
          payload.finalAssignment.attachmentUrl || null,
          payload.finalAssignment.maxScore || 100,
          payload.finalAssignment.id,
          courseId,
        ]
      );
      finalId = updated?.id;
    }

    if (!finalId) {
      const existingFinal = await queryOne<{ id: string }>(
        `SELECT id FROM assignments WHERE course_id = $1 AND module_id IS NULL`,
        [courseId]
      );
      if (existingFinal) {
        await query(
          `UPDATE assignments
           SET title = $1, description = $2, attachment_url = $3, max_score = $4, updated_at = NOW()
           WHERE id = $5`,
          [
            payload.finalAssignment.title,
            payload.finalAssignment.description,
            payload.finalAssignment.attachmentUrl || null,
            payload.finalAssignment.maxScore || 100,
            existingFinal.id,
          ]
        );
      } else {
        await query(
          `INSERT INTO assignments (course_id, module_id, title, description, attachment_url, max_score, created_by)
           VALUES ($1, NULL, $2, $3, $4, $5, $6)`,
          [
            courseId,
            payload.finalAssignment.title,
            payload.finalAssignment.description,
            payload.finalAssignment.attachmentUrl || null,
            payload.finalAssignment.maxScore || 100,
            actorId,
          ]
        );
      }
    }
  } else if (replaceMissing) {
    await query(`DELETE FROM assignments WHERE course_id = $1 AND module_id IS NULL`, [courseId]);
  }
}
