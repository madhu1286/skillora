import { NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";

export async function GET() {
  try {
    const user = await requireRole(["mentor", "admin"]);

    const mentor = await queryOne<{
      id: string;
      display_name: string;
      qualification: string;
      specialization: string;
      availability_status: string;
    }>(`SELECT * FROM mentors WHERE user_id = $1`, [user.id]);

    if (!mentor && user.role === "mentor") {
      return NextResponse.json({
        mentor: null,
        stats: {
          assignedStudents: 0,
          avgProgress: 0,
          completedAssignments: 0,
          pendingAssignments: 0,
          totalModulesCompletedAcrossStudents: 0,
        },
        mentorCourses: [],
        assignedStudents: [],
        assignmentStatusList: [],
        notifications: [],
      });
    }

    const mentorId = mentor?.id;
    const scopeCondition = mentorId
      ? `(e.assigned_mentor_id = $1 OR e.preferred_mentor_id = $1 OR EXISTS (SELECT 1 FROM course_mentors cm WHERE cm.course_id = e.course_id AND cm.mentor_id = $1))`
      : `TRUE`;
    const params = mentorId ? [mentorId] : [];

    const [
      assignedStudentsRes,
      assignmentStatusRes,
      notificationsRes,
      courseMentorsRes,
    ] = await Promise.all([
      query<{
        enrollment_id: string;
        student_id: string;
        course_id: string;
        student_name: string;
        student_email: string;
        student_phone: string | null;
        course_code: string;
        course_title: string;
        progress_percent: string;
        enrollment_status: string;
        lessons_completed: number;
        total_lessons: number;
      }>(
        `SELECT e.id AS enrollment_id, e.user_id AS student_id, e.course_id,
                u.full_name AS student_name, u.email AS student_email, u.phone AS student_phone,
                c.course_code, c.title AS course_title, e.progress_percent::text, e.status AS enrollment_status,
                (SELECT COUNT(*)::int FROM lesson_progress lp
                 WHERE lp.user_id = e.user_id AND lp.course_id = e.course_id AND lp.completed = TRUE) AS lessons_completed,
                (SELECT COUNT(*)::int FROM lessons l
                 JOIN course_modules m ON m.id = l.module_id
                 WHERE m.course_id = e.course_id) AS total_lessons
         FROM enrollments e
         JOIN users u ON u.id = e.user_id
         JOIN courses c ON c.id = e.course_id
         WHERE ${scopeCondition}
         ORDER BY e.progress_percent ASC, u.full_name ASC`,
        params
      ),
      query<{
        assignment_id: string;
        assignment_title: string;
        due_date: string | null;
        max_score: number;
        course_id: string;
        course_title: string;
        student_id: string;
        student_name: string;
        student_email: string;
        submission_id: string | null;
        submission_status: string;
        submission_text: string | null;
        file_url: string | null;
        score: number | null;
        feedback: string | null;
        submitted_at: string | null;
      }>(
        `SELECT a.id AS assignment_id, a.title AS assignment_title, a.due_date::text, a.max_score,
                c.id AS course_id, c.title AS course_title,
                u.id AS student_id, u.full_name AS student_name, u.email AS student_email,
                s.id AS submission_id,
                COALESCE(s.status, 'pending') AS submission_status,
                s.submission_text, s.file_url, s.score, s.feedback, s.submitted_at::text
         FROM enrollments e
         JOIN users u ON u.id = e.user_id
         JOIN courses c ON c.id = e.course_id
         JOIN assignments a ON a.course_id = e.course_id
         LEFT JOIN assignment_submissions s ON s.assignment_id = a.id AND s.student_id = e.user_id
         WHERE ${scopeCondition}
         ORDER BY CASE COALESCE(s.status, 'pending')
                    WHEN 'pending' THEN 1
                    WHEN 'resubmission_required' THEN 2
                    WHEN 'submitted' THEN 3
                    WHEN 'under_review' THEN 4
                    ELSE 5
                  END, a.due_date ASC NULLS LAST`,
        params
      ),
      query(
        `SELECT id, title, message, is_read, created_at::text
         FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20`,
        [user.id]
      ),
      mentorId
        ? query<{ course_id: string; course_code: string; course_title: string }>(
            `SELECT c.id AS course_id, c.course_code, c.title AS course_title
             FROM course_mentors cm
             JOIN courses c ON c.id = cm.course_id
             WHERE cm.mentor_id = $1
             ORDER BY c.created_at DESC`,
            [mentorId]
          )
        : query<{ course_id: string; course_code: string; course_title: string }>(
            `SELECT id AS course_id, course_code, title AS course_title
             FROM courses ORDER BY created_at DESC`
          ),
    ]);

    const students = assignedStudentsRes.rows;
    const assigns = assignmentStatusRes.rows;
    const courseIds = Array.from(
      new Set([
        ...students.map((s) => s.course_id),
        ...courseMentorsRes.rows.map((c) => c.course_id),
      ])
    );

    const modulesByCourse = new Map<
      string,
      Array<{ id: string; course_id: string; module_order: number; week_number: number | null; title: string }>
    >();
    const lessonsByModule = new Map<string, string[]>();
    const examsByCourse = new Map<
      string,
      Array<{ id: string; module_id: string | null; is_final_exam: boolean; title: string }>
    >();
    const completedLessonsByUser = new Map<string, Set<string>>();
    const attemptsByUserExam = new Map<string, { passed: boolean; bestScore: number }>();

    if (courseIds.length > 0) {
      const [modulesRes, lessonsRes, examsRes, progressRes, attemptsRes] = await Promise.all([
        query<{ id: string; course_id: string; module_order: number; week_number: number | null; title: string }>(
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
        query<{ id: string; course_id: string; module_id: string | null; is_final_exam: boolean; title: string }>(
          `SELECT id, course_id, module_id, is_final_exam, title
           FROM main_examinations
           WHERE course_id = ANY($1::uuid[])`,
          [courseIds]
        ),
        students.length > 0
          ? query<{ user_id: string; lesson_id: string }>(
              `SELECT user_id, lesson_id
               FROM lesson_progress
               WHERE completed = TRUE AND course_id = ANY($1::uuid[])`,
              [courseIds]
            )
          : Promise.resolve({ rows: [] as Array<{ user_id: string; lesson_id: string }> }),
        students.length > 0
          ? query<{ user_id: string; exam_id: string; passed: boolean; score_percent: string }>(
              `SELECT user_id, exam_id, passed, score_percent::text
               FROM quiz_attempts
               WHERE course_id = ANY($1::uuid[]) AND exam_id IS NOT NULL`,
              [courseIds]
            )
          : Promise.resolve({ rows: [] as Array<{ user_id: string; exam_id: string; passed: boolean; score_percent: string }> }),
      ]);

      for (const m of modulesRes.rows) {
        const list = modulesByCourse.get(m.course_id) || [];
        list.push(m);
        modulesByCourse.set(m.course_id, list);
      }
      for (const l of lessonsRes.rows) {
        const list = lessonsByModule.get(l.module_id) || [];
        list.push(l.id);
        lessonsByModule.set(l.module_id, list);
      }
      for (const ex of examsRes.rows) {
        const list = examsByCourse.get(ex.course_id) || [];
        list.push(ex);
        examsByCourse.set(ex.course_id, list);
      }
      for (const lp of progressRes.rows) {
        const set = completedLessonsByUser.get(lp.user_id) || new Set<string>();
        set.add(lp.lesson_id);
        completedLessonsByUser.set(lp.user_id, set);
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
    }

    const enrichedStudents = students.map((st) => {
      const courseModules = modulesByCourse.get(st.course_id) || [];
      const courseExams = examsByCourse.get(st.course_id) || [];
      const nonFinalExams = courseExams.filter((e) => !e.is_final_exam);
      const finalExams = courseExams.filter((e) => e.is_final_exam);
      const doneSet = completedLessonsByUser.get(st.student_id) || new Set<string>();

      let modulesCompleted = 0;
      const moduleBreakdown = courseModules.map((m, idx) => {
        const mLessons = lessonsByModule.get(m.id) || [];
        const lessonsDone = mLessons.filter((lid) => doneSet.has(lid)).length;
        const mQuiz = nonFinalExams.find((e) => e.module_id === m.id) || null;
        const quizStats = mQuiz ? attemptsByUserExam.get(`${st.student_id}:${mQuiz.id}`) : undefined;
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
        (ex) => attemptsByUserExam.get(`${st.student_id}:${ex.id}`)?.passed
      ).length;
      const finalBest = finalExams.reduce<{ passed: boolean; bestScore: number | null }>(
        (acc, ex) => {
          const stat = attemptsByUserExam.get(`${st.student_id}:${ex.id}`);
          if (!stat) return acc;
          return {
            passed: acc.passed || stat.passed,
            bestScore: Math.max(acc.bestScore ?? 0, Math.round(stat.bestScore)),
          };
        },
        { passed: false, bestScore: null }
      );

      return {
        ...st,
        modules_completed: modulesCompleted,
        total_modules: courseModules.length,
        quizzes_passed: quizzesPassed,
        total_quizzes: nonFinalExams.length,
        final_exam_passed: finalBest.passed,
        final_exam_score: finalBest.bestScore,
        module_breakdown: moduleBreakdown,
      };
    });

    const courseMap = new Map<
      string,
      {
        courseId: string;
        courseCode: string;
        courseTitle: string;
        totalModules: number;
        enrolledCount: number;
        completedAllModulesCount: number;
        totalProgressSum: number;
      }
    >();

    for (const cm of courseMentorsRes.rows) {
      courseMap.set(cm.course_id, {
        courseId: cm.course_id,
        courseCode: cm.course_code,
        courseTitle: cm.course_title,
        totalModules: (modulesByCourse.get(cm.course_id) || []).length,
        enrolledCount: 0,
        completedAllModulesCount: 0,
        totalProgressSum: 0,
      });
    }

    for (const st of enrichedStudents) {
      const existing = courseMap.get(st.course_id) || {
        courseId: st.course_id,
        courseCode: st.course_code,
        courseTitle: st.course_title,
        totalModules: st.total_modules,
        enrolledCount: 0,
        completedAllModulesCount: 0,
        totalProgressSum: 0,
      };
      existing.enrolledCount += 1;
      existing.totalProgressSum += Number(st.progress_percent || 0);
      if (st.total_modules > 0 && st.modules_completed >= st.total_modules) {
        existing.completedAllModulesCount += 1;
      }
      courseMap.set(st.course_id, existing);
    }

    const mentorCourses = Array.from(courseMap.values()).map((c) => ({
      courseId: c.courseId,
      courseCode: c.courseCode,
      courseTitle: c.courseTitle,
      totalModules: c.totalModules,
      enrolledCount: c.enrolledCount,
      completedAllModulesCount: c.completedAllModulesCount,
      avgProgress:
        c.enrolledCount > 0 ? Math.round(c.totalProgressSum / c.enrolledCount) : 0,
    }));

    const avgProgress =
      enrichedStudents.length > 0
        ? Math.round(
            enrichedStudents.reduce((sum, s) => sum + Number(s.progress_percent || 0), 0) /
              enrichedStudents.length
          )
        : 0;

    return NextResponse.json({
      mentor,
      stats: {
        assignedStudents: enrichedStudents.length,
        avgProgress,
        completedAssignments: assigns.filter((a) => a.submission_status === "approved").length,
        pendingAssignments: assigns.filter((a) => a.submission_status !== "approved").length,
        totalModulesCompletedAcrossStudents: enrichedStudents.reduce(
          (sum, s) => sum + s.modules_completed,
          0
        ),
      },
      mentorCourses,
      assignedStudents: enrichedStudents,
      assignmentStatusList: assigns,
      notifications: notificationsRes.rows,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Mentor overview error:", err);
    return NextResponse.json({ error: "Failed to load mentor dashboard" }, { status: 500 });
  }
}
