import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Award, Briefcase, CheckCircle2, ExternalLink, Lock } from "lucide-react";
import { query, queryOne } from "@/lib/db";
import { PublicNavbar } from "@/components/navbar/PublicNavbar";
import { Footer } from "@/components/layouts/Footer";
import { Badge, Card } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function PublicPortfolioPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const portfolio = await queryOne<{
    user_id: string;
    slug: string;
    headline: string;
    summary: string | null;
    skills: string[];
    projects: Array<{ title: string; description: string; tech?: string[] }>;
    achievements: string[];
    is_public: boolean;
    show_certificates: boolean;
    show_internships: boolean;
    full_name: string;
    avatar_url: string | null;
    college_name: string | null;
    skill_points: number;
    learning_streak: number;
    badges: string[];
  }>(
    `SELECT sp.*, u.full_name, u.avatar_url, st.college_name, st.skill_points, st.learning_streak, st.badges
     FROM student_portfolios sp
     JOIN users u ON u.id = sp.user_id
     LEFT JOIN student_profiles st ON st.user_id = sp.user_id
     WHERE sp.slug = $1`,
    [slug]
  );

  if (!portfolio) notFound();

  if (!portfolio.is_public) {
    return (
      <div className="min-h-screen flex flex-col">
        <PublicNavbar />
        <main className="flex-1 mx-auto max-w-xl px-4 py-20 text-center">
          <Card className="p-8 space-y-3">
            <Lock className="h-10 w-10 text-slate-400 mx-auto" />
            <h1 className="text-xl font-bold">Private Student Portfolio</h1>
            <p className="text-sm text-slate-500">
              This student has set their portfolio visibility to private.
            </p>
          </Card>
        </main>
        <Footer />
      </div>
    );
  }

  const [certsRes, internshipsRes, completedCoursesRes] = await Promise.all([
    portfolio.show_certificates
      ? query<{ certificate_code: string; program_title: string; issue_date: string }>(
          `SELECT certificate_code, program_title, issue_date::text
           FROM certificates WHERE user_id = $1 AND status = 'valid'`,
          [portfolio.user_id]
        )
      : Promise.resolve({ rows: [] }),
    portfolio.show_internships
      ? query<{ title: string; duration: string; status: string }>(
          `SELECT ip.title, ip.duration, ie.status
           FROM internship_enrollments ie
           JOIN internship_programs ip ON ip.id = ie.internship_id
           WHERE ie.student_id = $1`,
          [portfolio.user_id]
        )
      : Promise.resolve({ rows: [] }),
    query<{ title: string; duration: string }>(
      `SELECT c.title, c.duration
       FROM enrollments e
       JOIN courses c ON c.id = e.course_id
       WHERE e.user_id = $1 AND e.status = 'completed'`,
      [portfolio.user_id]
    ),
  ]);

  return (
    <div className="min-h-screen flex flex-col">
      <PublicNavbar />
      <main className="flex-1 mx-auto max-w-5xl w-full px-4 py-12 space-y-8">
        <Card className="p-8 grindit-gradient text-white">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
            <img
              src={
                portfolio.avatar_url ||
                `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(portfolio.full_name)}`
              }
              alt={portfolio.full_name}
              className="h-20 w-20 rounded-2xl border-2 border-cyan-400 object-cover"
            />
            <div className="flex-1">
              <Badge variant="cyan">Verified Grindit Up Portfolio</Badge>
              <h1 className="text-3xl font-extrabold mt-2">{portfolio.full_name}</h1>
              <p className="text-cyan-200 font-medium">{portfolio.headline}</p>
              {portfolio.college_name && (
                <p className="text-xs text-slate-300 mt-1">{portfolio.college_name}</p>
              )}
            </div>
            <div className="rounded-2xl bg-white/10 p-4 text-center">
              <p className="text-2xl font-extrabold text-cyan-300">
                {portfolio.skill_points}
              </p>
              <p className="text-xs text-slate-200">Skill Points</p>
            </div>
          </div>
          {portfolio.summary && (
            <p className="mt-5 text-sm text-slate-200 max-w-3xl">{portfolio.summary}</p>
          )}
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="p-6 space-y-3">
            <h2 className="font-bold text-lg">Verified Skills & Badges</h2>
            <div className="flex flex-wrap gap-2">
              {(portfolio.skills || []).map((s) => (
                <Badge key={s} variant="purple">
                  {s}
                </Badge>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 pt-2">
              {(portfolio.badges || []).map((b) => (
                <Badge key={b} variant="cyan">
                  ★ {b}
                </Badge>
              ))}
            </div>
          </Card>

          <Card className="p-6 space-y-3">
            <h2 className="font-bold text-lg">Completed Courses</h2>
            {completedCoursesRes.rows.length === 0 ? (
              <p className="text-sm text-slate-500">Courses in progress.</p>
            ) : (
              <ul className="space-y-2">
                {completedCoursesRes.rows.map((c) => (
                  <li key={c.title} className="flex items-center gap-2 text-sm">
                    <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    <span className="font-medium">{c.title}</span>
                    <span className="text-xs text-slate-500">({c.duration})</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card className="p-6 space-y-4">
          <h2 className="font-bold text-lg flex items-center gap-2">
            <Award className="h-5 w-5 text-cyan-500" />
            QR-Verified Certificates
          </h2>
          {certsRes.rows.length === 0 ? (
            <p className="text-sm text-slate-500">No public certificates yet.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {certsRes.rows.map((c) => (
                <Link
                  key={c.certificate_code}
                  href={`/verify/${c.certificate_code}`}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between hover:border-cyan-500"
                >
                  <div>
                    <p className="font-bold text-sm">{c.program_title}</p>
                    <p className="text-xs font-mono text-slate-500 mt-0.5">
                      {c.certificate_code} • Issued {c.issue_date}
                    </p>
                  </div>
                  <ExternalLink className="h-4 w-4 text-cyan-500" />
                </Link>
              ))}
            </div>
          )}
        </Card>

        {portfolio.projects?.length > 0 && (
          <Card className="p-6 space-y-4">
            <h2 className="font-bold text-lg flex items-center gap-2">
              <Briefcase className="h-5 w-5 text-violet-600" />
              Projects & Internships
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {portfolio.projects.map((p) => (
                <div
                  key={p.title}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-4"
                >
                  <h3 className="font-bold text-sm">{p.title}</h3>
                  <p className="text-xs text-slate-500 mt-1">{p.description}</p>
                </div>
              ))}
              {internshipsRes.rows.map((i) => (
                <div
                  key={i.title}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-4"
                >
                  <Badge variant="purple" className="mb-1">
                    Internship ({i.status})
                  </Badge>
                  <h3 className="font-bold text-sm">{i.title}</h3>
                  <p className="text-xs text-slate-500 mt-1">Duration: {i.duration}</p>
                </div>
              ))}
            </div>
          </Card>
        )}
      </main>
      <Footer />
    </div>
  );
}
