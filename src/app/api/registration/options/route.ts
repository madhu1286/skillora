import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { getRazorpayPublicConfig } from "@/lib/payments/razorpay";

export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("course");
  const user = await getSessionUser();

  const coursesRes = await query<{
    id: string;
    course_code: string;
    title: string;
    slug: string;
    duration: string;
    fee_amount: string;
    course_type: string;
  }>(
    `SELECT id, course_code, title, slug, duration, fee_amount::text, course_type
     FROM courses WHERE status = 'approved' AND is_published = TRUE ORDER BY created_at ASC`
  );

  const selected = slug
    ? coursesRes.rows.find((c) => c.slug === slug) ?? coursesRes.rows[0]
    : coursesRes.rows[0];

  let mentors: unknown[] = [];
  let unmetPrerequisites: Array<{ id: string; title: string; slug: string }> = [];

  if (selected) {
    const mRes = await query(
      `SELECT m.id, m.display_name, m.photo_url, m.qualification, m.experience_years,
              m.specialization, m.availability_status, m.max_capacity, m.active_students_count, m.rating
       FROM course_mentors cm
       JOIN mentors m ON m.id = cm.mentor_id
       WHERE cm.course_id = $1`,
      [selected.id]
    );
    mentors = mRes.rows;

    if (mentors.length === 0) {
      const allM = await query(
        `SELECT id, display_name, photo_url, qualification, experience_years,
                specialization, availability_status, max_capacity, active_students_count, rating
         FROM mentors`
      );
      mentors = allM.rows;
    }

    const prereqRes = await query<{ id: string; title: string; slug: string }>(
      `SELECT c.id, c.title, c.slug
       FROM course_prerequisites cp
       JOIN courses c ON c.id = cp.prerequisite_course_id
       WHERE cp.course_id = $1`,
      [selected.id]
    );

    if (user && prereqRes.rows.length > 0) {
      const doneRes = await query<{ course_id: string }>(
        `SELECT course_id FROM enrollments WHERE user_id = $1 AND status = 'completed'`,
        [user.id]
      );
      const doneSet = new Set(doneRes.rows.map((r) => r.course_id));
      unmetPrerequisites = prereqRes.rows.filter((p) => !doneSet.has(p.id));
    } else {
      unmetPrerequisites = prereqRes.rows;
    }
  }

  let studentProfile = null;
  if (user) {
    studentProfile = await queryOne(
      `SELECT dob::text, place, state, pincode, college_name, roll_number, academic_year, current_semester
       FROM student_profiles WHERE user_id = $1`,
      [user.id]
    );
  }

  return NextResponse.json({
    user,
    studentProfile,
    courses: coursesRes.rows,
    selectedCourse: selected ?? null,
    mentors,
    unmetPrerequisites,
    razorpay: getRazorpayPublicConfig(),
  });
}
