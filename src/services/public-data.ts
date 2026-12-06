import { query, queryOne } from "@/lib/db";

export async function getPublicHomeData() {
  const [
    cmsRows,
    coursesRes,
    internshipsRes,
    workshopsRes,
    mentorsRes,
    statsRow,
    announcementsRes,
  ] = await Promise.all([
    query<{ section_key: string; content: unknown }>(
      `SELECT section_key, content FROM homepage_content`
    ),
    query<{
      id: string;
      course_code: string;
      title: string;
      slug: string;
      description: string;
      category_name: string | null;
      image_url: string | null;
      duration: string;
      course_type: string;
      fee_amount: string;
      skills_covered: string[];
      instructor_name: string | null;
      camera_verification_required: boolean;
    }>(
      `SELECT c.id, c.course_code, c.title, c.slug, c.description,
              cat.name AS category_name, c.image_url, c.duration, c.course_type,
              c.fee_amount::text, c.skills_covered, u.full_name AS instructor_name,
              c.camera_verification_required
       FROM courses c
       LEFT JOIN course_categories cat ON cat.id = c.category_id
       LEFT JOIN users u ON u.id = c.instructor_id
       WHERE c.status = 'approved' AND c.is_published = TRUE
       ORDER BY c.created_at ASC`
    ),
    query<{
      id: string;
      title: string;
      slug: string;
      description: string;
      category: string;
      internship_type: string;
      duration: string;
      fee_amount: string;
      seats_total: number;
      seats_filled: number;
      required_skills: string[];
      start_date: string | null;
    }>(
      `SELECT id, title, slug, description, category, internship_type, duration,
              fee_amount::text, seats_total, seats_filled, required_skills, start_date::text
       FROM internship_programs
       WHERE status IN ('approved', 'active')
       ORDER BY created_at ASC`
    ),
    query<{
      id: string;
      title: string;
      slug: string;
      description: string;
      speaker_name: string;
      speaker_role: string | null;
      workshop_date: string;
      duration_minutes: number;
      mode: string;
      seat_limit: number;
      fee_amount: string;
      whatsapp_group_link: string | null;
      status: string;
    }>(
      `SELECT id, title, slug, description, speaker_name, speaker_role,
              workshop_date::text, duration_minutes, mode, seat_limit, fee_amount::text, whatsapp_group_link, status
       FROM workshops
       WHERE status IN ('upcoming', 'live')
       ORDER BY workshop_date ASC`
    ),
    query<{
      id: string;
      display_name: string;
      photo_url: string | null;
      qualification: string;
      experience_years: number;
      specialization: string;
      bio: string | null;
      availability_status: string;
      rating: string;
      courses_handled: string[];
    }>(
      `SELECT m.id, m.display_name, m.photo_url, m.qualification, m.experience_years,
              m.specialization, m.bio, m.availability_status, m.rating::text,
              COALESCE(
                (SELECT json_agg(c.title)
                 FROM course_mentors cm
                 JOIN courses c ON c.id = cm.course_id
                 WHERE cm.mentor_id = m.id AND c.is_published = TRUE),
                '[]'::json
              ) AS courses_handled
       FROM mentors m
       ORDER BY m.rating DESC, m.experience_years DESC`
    ),
    queryOne<{
      students_trained: string;
      courses_completed: string;
      internships_completed: string;
      certificates_issued: string;
      college_collaborations: string;
    }>(
      `SELECT
         (SELECT COUNT(*) FROM users WHERE role = 'student')::text AS students_trained,
         (SELECT COUNT(*) FROM enrollments WHERE status = 'completed')::text AS courses_completed,
         (SELECT COUNT(*) FROM internship_enrollments WHERE status = 'completed')::text AS internships_completed,
         (SELECT COUNT(*) FROM certificates WHERE status = 'valid')::text AS certificates_issued,
         (SELECT COUNT(*) FROM college_partnerships WHERE status = 'active')::text AS college_collaborations`
    ),
    query<{ id: string; title: string; content: string; created_at: string }>(
      `SELECT id, title, content, created_at::text
       FROM announcements
       WHERE audience IN ('all', 'students')
       ORDER BY is_pinned DESC, created_at DESC
       LIMIT 4`
    ),
  ]);

  const cms: Record<string, unknown> = {};
  for (const row of cmsRows.rows) {
    cms[row.section_key] = row.content;
  }

  return {
    cms,
    courses: coursesRes.rows,
    internships: internshipsRes.rows,
    workshops: workshopsRes.rows,
    mentors: mentorsRes.rows,
    stats: {
      studentsTrained: parseInt(statsRow?.students_trained || "0", 10),
      coursesCompleted: parseInt(statsRow?.courses_completed || "0", 10),
      internshipsCompleted: parseInt(statsRow?.internships_completed || "0", 10),
      certificatesIssued: parseInt(statsRow?.certificates_issued || "0", 10),
      collegeCollaborations: parseInt(statsRow?.college_collaborations || "0", 10),
    },
    announcements: announcementsRes.rows,
  };
}
