import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Lock,
  Sparkles,
  Star,
} from "lucide-react";
import { query, queryOne } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const course = await queryOne<{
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
    eligibility: string | null;
    learning_outcomes: string[];
    skills_covered: string[];
    instructor_name: string | null;
    start_date: string | null;
    end_date: string | null;
    enrollment_deadline: string | null;
    certificate_available: boolean;
    camera_verification_required: boolean;
  }>(
    `SELECT c.*, cat.name AS category_name, u.full_name AS instructor_name
     FROM courses c
     LEFT JOIN course_categories cat ON cat.id = c.category_id
     LEFT JOIN users u ON u.id = c.instructor_id
     WHERE c.slug = $1 AND c.status = 'approved' AND c.is_published = TRUE`,
    [slug]
  );

  if (!course) notFound();

  const [modulesRes, prereqRes, recsRes, mentorsRes, reviewsRes, user] =
    await Promise.all([
      query<{
        id: string;
        module_order: number;
        title: string;
        description: string;
        estimated_minutes: number;
      }>(
        `SELECT id, module_order, title, description, estimated_minutes
         FROM course_modules WHERE course_id = $1 ORDER BY module_order ASC`,
        [course.id]
      ),
      query<{ id: string; title: string; slug: string }>(
        `SELECT c.id, c.title, c.slug
         FROM course_prerequisites cp
         JOIN courses c ON c.id = cp.prerequisite_course_id
         WHERE cp.course_id = $1`,
        [course.id]
      ),
      query<{
        id: string;
        title: string;
        slug: string;
        duration: string;
        fee_amount: string;
        relationship_type: string;
        benefit_summary: string;
      }>(
        `SELECT c.id, c.title, c.slug, c.duration, c.fee_amount::text,
                cr.relationship_type, cr.benefit_summary
         FROM course_recommendations cr
         JOIN courses c ON c.id = cr.recommended_course_id
         WHERE cr.course_id = $1 AND c.status = 'approved' AND c.is_published = TRUE
         ORDER BY cr.priority_order ASC`,
        [course.id]
      ),
      query<{
        id: string;
        display_name: string;
        qualification: string;
        experience_years: number;
        specialization: string;
        availability_status: string;
      }>(
        `SELECT m.id, m.display_name, m.qualification, m.experience_years, m.specialization, m.availability_status
         FROM course_mentors cm
         JOIN mentors m ON m.id = cm.mentor_id
         WHERE cm.course_id = $1`,
        [course.id]
      ),
      query<{
        id: string;
        rating: number;
        title: string;
        comment: string;
        author_name: string;
        created_at: string;
      }>(
        `SELECT r.id, r.rating, r.title, r.comment, u.full_name AS author_name, r.created_at::text
         FROM reviews r
         JOIN users u ON u.id = r.user_id
         WHERE r.course_id = $1 AND r.status = 'approved'
         ORDER BY r.created_at DESC`,
        [course.id]
      ),
      getSessionUser(),
    ]);

  let completedIds = new Set<string>();
  let isEnrolled = false;
  if (user) {
    const enrRes = await query<{ course_id: string; status: string }>(
      `SELECT course_id, status FROM enrollments WHERE user_id = $1`,
      [user.id]
    );
    completedIds = new Set(
      enrRes.rows.filter((e) => e.status === "completed").map((e) => e.course_id)
    );
    isEnrolled = enrRes.rows.some(
      (e) =>
        e.course_id === course.id &&
        (e.status === "active" || e.status === "completed")
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-12">
      {/* Header Hero */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="cyan">{course.course_code}</Badge>
            <Badge variant="purple">
              {course.course_type.replace("_", " ").toUpperCase()}
            </Badge>
            {course.category_name && (
              <Badge variant="default">{course.category_name}</Badge>
            )}
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            {course.title}
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-400 leading-relaxed">
            {course.description}
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
              <p className="text-[11px] text-slate-500">Duration</p>
              <p className="text-sm font-bold flex items-center gap-1.5 mt-0.5">
                <Clock className="h-4 w-4 text-violet-600" />
                {course.duration}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
              <p className="text-[11px] text-slate-500">Instructor</p>
              <p className="text-sm font-bold mt-0.5">
                {course.instructor_name || "Grindit Up Faculty"}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
              <p className="text-[11px] text-slate-500">Starts</p>
              <p className="text-sm font-bold flex items-center gap-1.5 mt-0.5">
                <Calendar className="h-4 w-4 text-cyan-500" />
                {formatDate(course.start_date)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
              <p className="text-[11px] text-slate-500">Passing Bar</p>
              <p className="text-sm font-bold flex items-center gap-1.5 mt-0.5">
                <Award className="h-4 w-4 text-emerald-500" />
                75% Exams
              </p>
            </div>
          </div>
        </div>

        {/* Sticky Enrollment Card */}
        <Card className="lg:col-span-4 overflow-hidden border-violet-200 dark:border-violet-900">
          <img
            src={
              course.image_url ||
              "https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=900&q=80"
            }
            alt={course.title}
            className="h-44 w-full object-cover"
          />
          <div className="p-6 space-y-4">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-slate-500">Total Fee</span>
              <span className="text-3xl font-extrabold text-slate-900 dark:text-white">
                {formatCurrency(course.fee_amount)}
              </span>
            </div>

            {isEnrolled ? (
              <Link href={`/student/courses/${course.slug}`}>
                <Button variant="cyan" size="lg" className="w-full">
                  Start Learning →
                </Button>
              </Link>
            ) : (
              <Link href={`/registration?course=${course.slug}`}>
                <Button variant="primary" size="lg" className="w-full">
                  Enroll & Choose Mentor
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            )}

            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400 pt-2">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                {modulesRes.rows.length} structured learning modules
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                3-level practice quiz + evaluated module exams
              </li>
              {course.certificate_available && (
                <li className="flex items-center gap-2">
                  <Award className="h-4 w-4 text-cyan-500" />
                  QR-verified PDF certificate emailed on completion
                </li>
              )}
              {course.camera_verification_required && (
                <li className="flex items-center gap-2">
                  <Camera className="h-4 w-4 text-violet-500" />
                  Consent-based camera assessment on final exam
                </li>
              )}
            </ul>
          </div>
        </Card>
      </div>

      {/* Prerequisites & Learning Outcomes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6 space-y-4">
          <h2 className="text-xl font-bold">What You Will Achieve</h2>
          <ul className="space-y-2.5">
            {(course.learning_outcomes || []).map((o) => (
              <li key={o} className="flex items-start gap-2.5 text-sm">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>{o}</span>
              </li>
            ))}
          </ul>
          <div className="pt-3 flex flex-wrap gap-2">
            {(course.skills_covered || []).map((sk) => (
              <Badge key={sk} variant="purple">
                {sk}
              </Badge>
            ))}
          </div>
        </Card>

        <Card className="p-6 space-y-4">
          <h2 className="text-xl font-bold">Prerequisites & Eligibility</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {course.eligibility || "Open to all eligible students and learners."}
          </p>
          {prereqRes.rows.length === 0 ? (
            <p className="text-sm font-medium text-emerald-600 dark:text-emerald-400">
              No prior course prerequisites required — ideal starting track!
            </p>
          ) : (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase text-slate-500">
                Recommended Prerequisites
              </p>
              {prereqRes.rows.map((p) => {
                const met = completedIds.has(p.id);
                return (
                  <Link
                    key={p.id}
                    href={`/courses/${p.slug}`}
                    className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-3 hover:bg-slate-50 dark:hover:bg-slate-800/60"
                  >
                    <span className="text-sm font-semibold">{p.title}</span>
                    {met ? (
                      <Badge variant="success">Completed</Badge>
                    ) : (
                      <Badge variant="warning">
                        <Lock className="h-3 w-3 mr-1" />
                        Prerequisite
                      </Badge>
                    )}
                  </Link>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Syllabus Modules */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-violet-600" />
          <h2 className="text-2xl font-extrabold">Curriculum Modules</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {modulesRes.rows.map((mod) => (
            <Card key={mod.id} className="p-5 flex items-start gap-4">
              <div className="h-9 w-9 rounded-xl bg-violet-600 text-white font-bold flex items-center justify-center shrink-0">
                {mod.module_order}
              </div>
              <div>
                <h3 className="font-bold">{mod.title}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  {mod.description}
                </p>
                <p className="text-[11px] text-cyan-600 dark:text-cyan-400 mt-2 font-medium">
                  Video + PDF Notes + 3 Practice Questions + 75% Module Exam
                </p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Available Mentors */}
      {mentorsRes.rows.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-2xl font-extrabold">Available Course Mentors</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {mentorsRes.rows.map((m) => (
              <Card key={m.id} className="p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold">{m.display_name}</h3>
                  <Badge variant="success">{m.availability_status}</Badge>
                </div>
                <p className="text-xs text-violet-700 dark:text-cyan-400 font-medium">
                  {m.qualification} ({m.experience_years}+ yrs)
                </p>
                <p className="text-xs text-slate-500">{m.specialization}</p>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Smart Course Recommendations */}
      {recsRes.rows.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-cyan-500" />
            <h2 className="text-2xl font-extrabold">
              Recommended Next Learning Path
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {recsRes.rows.map((rec) => (
              <Card key={rec.id} className="p-5 flex flex-col justify-between gap-3">
                <div>
                  <Badge variant="cyan" className="mb-2">
                    {rec.relationship_type.toUpperCase()} COURSE
                  </Badge>
                  <h3 className="font-bold text-lg">{rec.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                    {rec.benefit_summary}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-sm font-bold">
                    {rec.duration} • {formatCurrency(rec.fee_amount)}
                  </span>
                  <Link href={`/courses/${rec.slug}`}>
                    <Button size="sm" variant="outline">
                      Explore Track →
                    </Button>
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Reviews */}
      {reviewsRes.rows.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-2xl font-extrabold">Student Reviews</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reviewsRes.rows.map((r) => (
              <Card key={r.id} className="p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm">{r.author_name}</span>
                  <div className="flex gap-0.5 text-amber-400">
                    {Array.from({ length: r.rating }).map((_, idx) => (
                      <Star key={idx} className="h-3.5 w-3.5 fill-current" />
                    ))}
                  </div>
                </div>
                <p className="font-semibold text-sm">{r.title}</p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {r.comment}
                </p>
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
