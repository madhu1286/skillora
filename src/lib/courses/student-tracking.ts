import { query } from "@/lib/db";

export interface ModuleProgressBreakdownItem {
  moduleId: string;
  moduleOrder: number;
  weekNumber: number;
  title: string;
  lessonsDone: number;
  totalLessons: number;
  quizPassed: boolean | null;
  bestQuizScore: number | null;
  completed: boolean;
}

export interface StudentCourseTrackingMetrics {
  modules_completed: number;
  total_modules: number;
  lessons_completed: number;
  total_lessons: number;
  quizzes_passed: number;
  total_quizzes: number;
  assignments_submitted: number;
  assignments_approved: number;
  total_assignments: number;
  final_exam_passed: boolean;
  final_exam_score: number | null;
  module_breakdown: ModuleProgressBreakdownItem[];
}

export async function computeCourseProgressTracking(params: {
  enrollments: Array<{ studentId: string; courseId: string }>;
  extraCourseIds?: string[];
}): Promise<{
  byEnrollmentKey: Map<string, StudentCourseTrackingMetrics>;
  moduleCountByCourse: Map<string, number>;
}> {
  const courseIds = Array.from(
    new Set([
      ...params.enrollments.map((e) => e.courseId),
      ...(params.extraCourseIds || []),
    ])
  );

  const byEnrollmentKey = new Map<string, StudentCourseTrackingMetrics>();
  const moduleCountByCourse = new Map<string, number>();

  if (courseIds.length === 0) {
    return { byEnrollmentKey, moduleCountByCourse };
  }

  const hasEnrollments = params.enrollments.length > 0;
  const [modulesRes, lessonsRes, examsRes, assignmentsRes, progressRes, attemptsRes, submissionsRes] =
    await Promise.all([
      query<{
        id: string;
        course_id: string;
        module_order: number;
        week_number: number | null;
        title: string;
      }>(
        `SELECT id, course_id, module_order, week_number, title
         FROM course_modules
         WHERE course_id = ANY($1::uuid[])
         ORDER BY module_order ASC`,
        [courseIds]
      ),
      query<{ id: string; module_id: string; course_id: string }>(
        `SELECT l.id, l.module_id, m.course_id
         FROM lessons l
         JOIN course_modules m ON m.id = l.module_id
         WHERE m.course_id = ANY($1::uuid[])`,
        [courseIds]
      ),
      query<{
        id: string;
        course_id: string;
        module_id: string | null;
        is_final_exam: boolean;
      }>(
        `SELECT id, course_id, module_id, is_final_exam
         FROM main_examinations
         WHERE course_id = ANY($1::uuid[])`,
        [courseIds]
      ),
      query<{ id: string; course_id: string }>(
        `SELECT id, course_id FROM assignments WHERE course_id = ANY($1::uuid[])`,
        [courseIds]
      ),
      hasEnrollments
        ? query<{ user_id: string; course_id: string; lesson_id: string }>(
            `SELECT user_id, course_id, lesson_id
             FROM lesson_progress
             WHERE completed = TRUE AND course_id = ANY($1::uuid[])`,
            [courseIds]
          )
        : Promise.resolve({ rows: [] as Array<{ user_id: string; course_id: string; lesson_id: string }> }),
      hasEnrollments
        ? query<{ user_id: string; exam_id: string; passed: boolean; score_percent: string }>(
            `SELECT user_id, exam_id, passed, score_percent::text
             FROM quiz_attempts
             WHERE course_id = ANY($1::uuid[]) AND exam_id IS NOT NULL`,
            [courseIds]
          )
        : Promise.resolve({ rows: [] as Array<{ user_id: string; exam_id: string; passed: boolean; score_percent: string }> }),
      hasEnrollments
        ? query<{ student_id: string; course_id: string; status: string }>(
            `SELECT student_id, course_id, status
             FROM assignment_submissions
             WHERE course_id = ANY($1::uuid[])`,
            [courseIds]
          )
        : Promise.resolve({ rows: [] as Array<{ student_id: string; course_id: string; status: string }> }),
    ]);

  const modulesByCourse = new Map<string, typeof modulesRes.rows>();
  const lessonsByModule = new Map<string, string[]>();
  const lessonsByCourse = new Map<string, number>();
  const examsByCourse = new Map<string, typeof examsRes.rows>();
  const assignmentsCountByCourse = new Map<string, number>();
  const completedLessonsByUserCourse = new Map<string, Set<string>>();
  const attemptsByUserExam = new Map<string, { passed: boolean; bestScore: number }>();
  const submissionStatsByUserCourse = new Map<string, { submitted: number; approved: number }>();

  for (const m of modulesRes.rows) {
    const list = modulesByCourse.get(m.course_id) || [];
    list.push(m);
    modulesByCourse.set(m.course_id, list);
  }
  for (const [cid, list] of modulesByCourse.entries()) {
    moduleCountByCourse.set(cid, list.length);
  }
  for (const l of lessonsRes.rows) {
    const list = lessonsByModule.get(l.module_id) || [];
    list.push(l.id);
    lessonsByModule.set(l.module_id, list);
    lessonsByCourse.set(l.course_id, (lessonsByCourse.get(l.course_id) ?? 0) + 1);
  }
  for (const ex of examsRes.rows) {
    const list = examsByCourse.get(ex.course_id) || [];
    list.push(ex);
    examsByCourse.set(ex.course_id, list);
  }
  for (const a of assignmentsRes.rows) {
    assignmentsCountByCourse.set(
      a.course_id,
      (assignmentsCountByCourse.get(a.course_id) ?? 0) + 1
    );
  }
  for (const lp of progressRes.rows) {
    const k = `${lp.user_id}:${lp.course_id}`;
    const set = completedLessonsByUserCourse.get(k) || new Set<string>();
    set.add(lp.lesson_id);
    completedLessonsByUserCourse.set(k, set);
  }
  for (const att of attemptsRes.rows) {
    const k = `${att.user_id}:${att.exam_id}`;
    const prev = attemptsByUserExam.get(k);
    const score = Number(att.score_percent || 0);
    attemptsByUserExam.set(k, {
      passed: Boolean(prev?.passed || att.passed),
      bestScore: Math.max(prev?.bestScore ?? 0, score),
    });
  }
  for (const s of submissionsRes.rows) {
    const k = `${s.student_id}:${s.course_id}`;
    const prev = submissionStatsByUserCourse.get(k) || { submitted: 0, approved: 0 };
    submissionStatsByUserCourse.set(k, {
      submitted: prev.submitted + (s.status !== "rejected" ? 1 : 0),
      approved: prev.approved + (s.status === "approved" ? 1 : 0),
    });
  }

  for (const enr of params.enrollments) {
    const key = `${enr.studentId}:${enr.courseId}`;
    const courseModules = modulesByCourse.get(enr.courseId) || [];
    const courseExams = examsByCourse.get(enr.courseId) || [];
    const nonFinalExams = courseExams.filter((e) => !e.is_final_exam);
    const finalExams = courseExams.filter((e) => e.is_final_exam);
    const doneSet = completedLessonsByUserCourse.get(key) || new Set<string>();

    let modulesCompleted = 0;
    const moduleBreakdown: ModuleProgressBreakdownItem[] = courseModules.map((m, idx) => {
      const mLessons = lessonsByModule.get(m.id) || [];
      const lessonsDone = mLessons.filter((lid) => doneSet.has(lid)).length;
      const mQuiz = nonFinalExams.find((e) => e.module_id === m.id) || null;
      const quizStats = mQuiz ? attemptsByUserExam.get(`${enr.studentId}:${mQuiz.id}`) : undefined;
      const allLessonsDone = mLessons.length === 0 || lessonsDone >= mLessons.length;
      const quizOk = !mQuiz || Boolean(quizStats?.passed);
      const hasUnits = mLessons.length > 0 || Boolean(mQuiz);
      const completed = hasUnits && allLessonsDone && quizOk;
      if (completed) modulesCompleted += 1;

      return {
        moduleId: m.id,
        moduleOrder: m.module_order,
        weekNumber: m.week_number ?? Math.floor(idx / 2) + 1,
        title: m.title,
        lessonsDone,
        totalLessons: mLessons.length,
        quizPassed: mQuiz ? Boolean(quizStats?.passed) : null,
        bestQuizScore: quizStats ? Math.round(quizStats.bestScore) : null,
        completed,
      };
    });

    const quizzesPassed = nonFinalExams.filter(
      (ex) => attemptsByUserExam.get(`${enr.studentId}:${ex.id}`)?.passed
    ).length;

    const finalBest = finalExams.reduce<{ passed: boolean; bestScore: number | null }>(
      (acc, ex) => {
        const stat = attemptsByUserExam.get(`${enr.studentId}:${ex.id}`);
        if (!stat) return acc;
        return {
          passed: acc.passed || stat.passed,
          bestScore: Math.max(acc.bestScore ?? 0, Math.round(stat.bestScore)),
        };
      },
      { passed: false, bestScore: null }
    );

    const subStats = submissionStatsByUserCourse.get(key) || { submitted: 0, approved: 0 };

    byEnrollmentKey.set(key, {
      modules_completed: modulesCompleted,
      total_modules: courseModules.length,
      lessons_completed: doneSet.size,
      total_lessons: lessonsByCourse.get(enr.courseId) ?? 0,
      quizzes_passed: quizzesPassed,
      total_quizzes: nonFinalExams.length,
      assignments_submitted: subStats.submitted,
      assignments_approved: subStats.approved,
      total_assignments: assignmentsCountByCourse.get(enr.courseId) ?? 0,
      final_exam_passed: finalBest.passed,
      final_exam_score: finalBest.bestScore,
      module_breakdown: moduleBreakdown,
    });
  }

  return { byEnrollmentKey, moduleCountByCourse };
}
