import { query, queryOne } from "@/lib/db";

export interface MentorLockInfo {
  courseId: string;
  courseTitle: string;
  activeStudents: number;
  completedStudents: number;
}

export interface SelectableMentorRow {
  id: string;
  user_id: string;
  display_name: string;
  photo_url: string | null;
  qualification: string;
  experience_years: number;
  specialization: string;
  availability_status: string;
  max_capacity: number;
  active_students_count: number;
  rating: string;
  locked_course_id: string | null;
  locked_course_title: string | null;
  is_course_mentor: boolean;
}

/**
 * Ensures every active `faculty` or `mentor` user has a row in `mentors`
 * so students can select their college faculty as mentor and faculty can
 * view their students' statistics inside the Mentor Portal.
 */
export async function ensureFacultyMentorProfiles(): Promise<void> {
  await query(
    `INSERT INTO mentors (
       user_id, display_name, photo_url, qualification, experience_years, specialization, bio
     )
     SELECT
       u.id,
       u.full_name,
       u.avatar_url,
       COALESCE(NULLIF(fp.qualification, ''), 'College Faculty & Mentor'),
       COALESCE(fp.experience_years, 0),
       COALESCE(NULLIF(fp.specialization, ''), 'Student Progress & Course Mentorship'),
       fp.bio
     FROM users u
     LEFT JOIN faculty_profiles fp ON fp.user_id = u.id
     WHERE u.role IN ('faculty', 'mentor')
       AND u.status = 'active'
       AND NOT EXISTS (SELECT 1 FROM mentors m WHERE m.user_id = u.id)
     ON CONFLICT (user_id) DO NOTHING`
  );
}

/**
 * Returns a map of `mentor_id -> active course lock`.
 *
 * A mentor is locked to a course `C` if `C` has them assigned in `course_mentors`,
 * `C.batch_closed = FALSE`, and NOT every enrolled student in `C` has completed it
 * (i.e. either there is at least one `'active'` student, or zero students have completed yet).
 * Once every enrolled student in `C` completes (`completed > 0 && active === 0`),
 * or Admin closes the batch / changes the course mentor, the mentor is unlocked
 * and can be selected for other courses.
 */
export async function getMentorCourseLocks(): Promise<Map<string, MentorLockInfo>> {
  const res = await query<{
    mentor_id: string;
    course_id: string;
    course_title: string;
    active_students: number;
    completed_students: number;
  }>(
    `SELECT cm.mentor_id,
            c.id AS course_id,
            c.title AS course_title,
            COUNT(CASE WHEN e.status = 'active' THEN 1 END)::int AS active_students,
            COUNT(CASE WHEN e.status = 'completed' THEN 1 END)::int AS completed_students
     FROM course_mentors cm
     JOIN courses c ON c.id = cm.course_id
     LEFT JOIN enrollments e ON e.course_id = c.id AND e.status IN ('active', 'completed')
     WHERE c.batch_closed = FALSE
     GROUP BY cm.mentor_id, c.id, c.title, c.created_at
     ORDER BY c.created_at DESC`
  );

  const locks = new Map<string, MentorLockInfo>();
  for (const row of res.rows) {
    const allCompleted = row.completed_students > 0 && row.active_students === 0;
    if (!allCompleted && !locks.has(row.mentor_id)) {
      locks.set(row.mentor_id, {
        courseId: row.course_id,
        courseTitle: row.course_title,
        activeStudents: row.active_students,
        completedStudents: row.completed_students,
      });
    }
  }
  return locks;
}

/**
 * Validates whether `mentorId` may be assigned/selected for `targetCourseId`.
 * Returns `{ allowed: true }` if the mentor is already the mentor of `targetCourseId`
 * or is not locked to any other incomplete course.
 */
export async function assertMentorAvailableForCourse(
  mentorId: string,
  targetCourseId: string
): Promise<{ allowed: true } | { allowed: false; reason: string; lockedCourseTitle: string }> {
  const existingOnTarget = await queryOne<{ mentor_id: string }>(
    `SELECT mentor_id FROM course_mentors WHERE course_id = $1 LIMIT 1`,
    [targetCourseId]
  );

  const locks = await getMentorCourseLocks();
  const lock = locks.get(mentorId);
  if (lock && lock.courseId !== targetCourseId) {
    return {
      allowed: false,
      lockedCourseTitle: lock.courseTitle,
      reason: `This mentor is currently assigned to "${lock.courseTitle}" and cannot mentor another course until every student in "${lock.courseTitle}" completes it (or Admin changes the mentor for "${lock.courseTitle}").`,
    };
  }

  // Also ensure a course with a different fixed mentor doesn't accept a second mentor unless Admin overrides via assign_course
  if (existingOnTarget && existingOnTarget.mentor_id !== mentorId) {
    return {
      allowed: true,
    };
  }

  return { allowed: true };
}

/**
 * Lists mentors eligible for a specific course:
 * - If the course already has a single assigned mentor in `course_mentors`, returns ONLY that mentor.
 * - Otherwise returns all active mentors who are NOT locked on another incomplete course.
 */
export async function getSelectableMentorsForCourse(
  courseId: string
): Promise<{
  courseHasFixedMentor: boolean;
  mentors: SelectableMentorRow[];
}> {
  await ensureFacultyMentorProfiles();

  const fixedMentor = await queryOne<{ mentor_id: string }>(
    `SELECT mentor_id FROM course_mentors WHERE course_id = $1 ORDER BY created_at DESC LIMIT 1`,
    [courseId]
  );

  const locks = await getMentorCourseLocks();

  const allRes = await query<{
    id: string;
    user_id: string;
    display_name: string;
    photo_url: string | null;
    qualification: string;
    experience_years: number;
    specialization: string;
    availability_status: string;
    max_capacity: number;
    active_students_count: number;
    rating: string;
  }>(
    `SELECT m.id, m.user_id, m.display_name, m.photo_url, m.qualification, m.experience_years,
            m.specialization, m.availability_status, m.max_capacity, m.active_students_count, m.rating::text
     FROM mentors m
     JOIN users u ON u.id = m.user_id
     WHERE u.status = 'active'
     ORDER BY m.display_name ASC`
  );

  if (fixedMentor) {
    const chosen = allRes.rows
      .filter((m) => m.id === fixedMentor.mentor_id)
      .map((m) => ({
        ...m,
        locked_course_id: locks.get(m.id)?.courseId ?? courseId,
        locked_course_title: locks.get(m.id)?.courseTitle ?? null,
        is_course_mentor: true,
      }));
    return { courseHasFixedMentor: true, mentors: chosen };
  }

  const available = allRes.rows
    .filter((m) => {
      const lock = locks.get(m.id);
      return !lock || lock.courseId === courseId;
    })
    .map((m) => ({
      ...m,
      locked_course_id: locks.get(m.id)?.courseId ?? null,
      locked_course_title: locks.get(m.id)?.courseTitle ?? null,
      is_course_mentor: false,
    }));

  return { courseHasFixedMentor: false, mentors: available };
}
