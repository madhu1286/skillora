"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  Bell,
  BookOpen,
  Briefcase,
  Calendar,
  Compass,
  Download,
  ExternalLink,
  Flame,
  GraduationCap,
  Heart,
  HelpCircle,
  LayoutDashboard,
  Sparkles,
  Trophy,
  UserCheck,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { PortalShell, type PortalNavItem } from "@/components/layouts/PortalShell";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { SessionUser } from "@/types";

interface StudentData {
  profile: {
    full_name: string;
    email: string;
    college_name: string | null;
    roll_number: string | null;
    skill_points: number;
    learning_streak: number;
    badges: string[];
  };
  enrollments: Array<{
    id: string;
    course_id: string;
    status: string;
    progress_percent: string;
    title: string;
    slug: string;
    duration: string;
    image_url: string | null;
    mentor_name: string | null;
    mentor_id: string | null;
  }>;
  assignments: Array<{
    id: string;
    title: string;
    due_date: string | null;
    course_title: string;
    course_slug: string;
    submission_status: string;
    feedback: string | null;
    score: number | null;
  }>;
  exams: Array<{
    id: string;
    title: string;
    course_title: string;
    course_slug: string;
    duration_minutes: number;
    camera_required: boolean;
    best_score: number;
    passed: boolean;
  }>;
  certificates: Array<{
    id: string;
    certificate_code: string;
    program_title: string;
    issue_date: string;
    status: string;
    qr_verify_url: string;
    pdf_url: string;
  }>;
  workshops: Array<{
    id: string;
    title: string;
    speaker_name: string;
    workshop_date: string;
    mode: string;
    fee_amount: string;
  }>;
  myWorkshops: Array<{
    id: string;
    workshop_id: string;
    title: string;
    workshop_date: string;
    meeting_link: string | null;
    attendance_status: string;
  }>;
  internships: Array<{
    id: string;
    title: string;
    internship_type: string;
    duration: string;
    description: string;
    fee_amount: string;
  }>;
  myInternships: Array<{
    id: string;
    internship_id: string;
    title: string;
    duration: string;
    application_status: string;
    enrollment_status: string | null;
    progress_percent: string | null;
    project_submission_url: string | null;
    mentor_feedback: string | null;
  }>;
  notifications: Array<{
    id: string;
    title: string;
    message: string;
    is_read: boolean;
    created_at: string;
  }>;
  portfolio: {
    slug: string;
    headline: string;
    summary: string | null;
    skills: string[];
    projects: Array<{ title: string; description: string }>;
    is_public: boolean;
    show_certificates: boolean;
    show_internships: boolean;
  } | null;
  meetings: Array<{
    id: string;
    mentor_name: string;
    scheduled_at: string;
    topic: string;
    meeting_link: string | null;
    status: string;
  }>;
  wishlist: Array<{
    id: string;
    course_id: string;
    title: string;
    slug: string;
    duration: string;
    fee_amount: string;
  }>;
  tickets: Array<{
    id: string;
    subject: string;
    status: string;
    priority: string;
    resolution_notes: string | null;
  }>;
  careers: Array<{
    id: string;
    title: string;
    company_name: string;
    location: string;
    job_type: string;
    salary_range: string | null;
    skills_required: string[];
    description: string;
    apply_url: string | null;
  }>;
  leaderboard: Array<{
    full_name: string;
    skill_points: number;
    learning_streak: number;
    badges: string[];
  }>;
  recommendedCourses: Array<{
    recommended_course_id: string;
    relationship_type: string;
    benefit_summary: string;
    title: string;
    slug: string;
    duration: string;
    fee_amount: string;
  }>;
  catalogCourses: Array<{
    id: string;
    title: string;
    slug: string;
    duration: string;
    fee_amount: string;
    category_name: string | null;
  }>;
  mentors: Array<{
    id: string;
    display_name: string;
    specialization: string;
    availability_status: string;
  }>;
}

export function StudentPortalClient({ user }: { user: SessionUser }) {
  const { toast } = useToast();
  const [tab, setTab] = useState("overview");
  const [data, setData] = useState<StudentData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [meetingForm, setMeetingForm] = useState({
    mentorId: "",
    scheduledAt: "",
    topic: "",
  });
  const [ticketForm, setTicketForm] = useState({
    subject: "",
    category: "general",
    priority: "medium",
    description: "",
  });
  const [internMotivation, setInternMotivation] = useState<Record<string, string>>({});
  const [projectForm, setProjectForm] = useState<{
    internshipId: string;
    projectUrl: string;
    projectNotes: string;
  }>({ internshipId: "", projectUrl: "", projectNotes: "" });
  const [portfolioForm, setPortfolioForm] = useState({
    headline: "",
    summary: "",
    skillsCsv: "",
    isPublic: true,
    newProjectTitle: "",
    newProjectDesc: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/student/overview");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load portal");
      setData(json);
      if (json.mentors?.[0]) {
        setMeetingForm((p) => ({ ...p, mentorId: p.mentorId || json.mentors[0].id }));
      }
      if (json.portfolio) {
        setPortfolioForm((p) => ({
          ...p,
          headline: json.portfolio.headline || "",
          summary: json.portfolio.summary || "",
          skillsCsv: (json.portfolio.skills || []).join(", "),
          isPublic: Boolean(json.portfolio.is_public),
        }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const studentAction = async (payload: unknown, title: string) => {
    const res = await fetch("/api/student/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      toast({ type: "error", title: "Action Failed", description: json.error });
      return false;
    }
    toast({ type: "success", title, description: json.message });
    await loadData();
    return true;
  };

  const unreadCount =
    data?.notifications.filter((n) => !n.is_read).length ?? 0;

  const navItems: PortalNavItem[] = [
    { id: "overview", label: "Dashboard", icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: "courses", label: "My Courses & LMS", icon: <BookOpen className="h-4 w-4" /> },
    { id: "internships", label: "Internships", icon: <Briefcase className="h-4 w-4" /> },
    { id: "workshops", label: "Workshops", icon: <Calendar className="h-4 w-4" /> },
    { id: "mentors", label: "Mentors & Meetings", icon: <UserCheck className="h-4 w-4" /> },
    { id: "certificates", label: "Certificates", icon: <Award className="h-4 w-4" /> },
    { id: "portfolio", label: "Portfolio & Badges", icon: <Trophy className="h-4 w-4" /> },
    { id: "careers", label: "Careers & Wishlist", icon: <Compass className="h-4 w-4" /> },
    { id: "support", label: "Helpdesk", icon: <HelpCircle className="h-4 w-4" /> },
    { id: "notifications", label: "Notifications", icon: <Bell className="h-4 w-4" />, badge: unreadCount },
  ];

  return (
    <PortalShell
      user={user}
      portalLabel="Student Learning Portal"
      navItems={navItems}
      activeTab={tab}
      onTabChange={setTab}
      unreadNotifications={unreadCount}
    >
      {loading && !data ? (
        <LoadingState label="Loading your learning workspace..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : data ? (
        <div className="space-y-6">
          {/* OVERVIEW */}
          {tab === "overview" && (
            <div className="space-y-6">
              <Card className="p-6 grindit-gradient text-white">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <Badge variant="cyan">Student Workspace</Badge>
                    <h2 className="text-2xl sm:text-3xl font-extrabold mt-2">
                      Welcome back, {data.profile.full_name}!
                    </h2>
                    <p className="text-sm text-slate-200 mt-1">
                      {data.profile.college_name || "Grindit Up Learner"}{" "}
                      {data.profile.roll_number ? `• ${data.profile.roll_number}` : ""}
                    </p>
                  </div>
                  <div className="flex gap-3">
                    <div className="rounded-2xl bg-white/10 px-4 py-3 text-center">
                      <p className="text-2xl font-extrabold text-cyan-300">
                        {data.profile.skill_points || 0}
                      </p>
                      <p className="text-[11px] text-slate-200">Skill Points</p>
                    </div>
                    <div className="rounded-2xl bg-white/10 px-4 py-3 text-center">
                      <p className="text-2xl font-extrabold text-amber-300 flex items-center justify-center gap-1">
                        <Flame className="h-5 w-5" />
                        {data.profile.learning_streak || 1}d
                      </p>
                      <p className="text-[11px] text-slate-200">Streak</p>
                    </div>
                  </div>
                </div>
              </Card>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <Card className="p-4">
                  <p className="text-xs text-slate-500">Enrolled Courses</p>
                  <p className="text-2xl font-extrabold mt-1">{data.enrollments.length}</p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-slate-500">Pending Assignments</p>
                  <p className="text-2xl font-extrabold mt-1">
                    {data.assignments.filter((a) => a.submission_status === "pending").length}
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-slate-500">Exams Pending</p>
                  <p className="text-2xl font-extrabold mt-1">
                    {data.exams.filter((e) => !e.passed).length}
                  </p>
                </Card>
                <Card className="p-4">
                  <p className="text-xs text-slate-500">Certificates Earned</p>
                  <p className="text-2xl font-extrabold mt-1">{data.certificates.length}</p>
                </Card>
              </div>

              {/* Enrolled Courses Progress */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold">Active Learning Tracks</h3>
                    <Link href="/courses">
                      <Button variant="outline" size="sm">Browse Catalog</Button>
                    </Link>
                  </div>
                  {data.enrollments.length === 0 ? (
                    <EmptyState
                      title="No active courses yet"
                      description="Explore our Admin-approved courses and enroll with your preferred mentor."
                      action={
                        <Link href="/courses">
                          <Button>Explore Courses</Button>
                        </Link>
                      }
                    />
                  ) : (
                    data.enrollments.map((enr) => (
                      <Card key={enr.id} className="p-5 space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <Badge variant={enr.status === "completed" ? "success" : "cyan"}>
                              {enr.status.toUpperCase()}
                            </Badge>
                            <h4 className="font-bold text-base mt-1">{enr.title}</h4>
                            <p className="text-xs text-slate-500">
                              Duration: {enr.duration} • Mentor: {enr.mentor_name || "Pending Assignment"}
                            </p>
                          </div>
                          <Link href={`/student/courses/${enr.slug}`}>
                            <Button size="sm">Open LMS →</Button>
                          </Link>
                        </div>
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span>Course Progress</span>
                            <span className="font-bold">{Math.round(Number(enr.progress_percent))}%</span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-violet-600 to-cyan-500"
                              style={{ width: `${Math.min(100, Number(enr.progress_percent))}%` }}
                            />
                          </div>
                        </div>
                      </Card>
                    ))
                  )}
                </div>

                {/* Progress Analytics Chart & Smart Recommendations */}
                <div className="lg:col-span-5 space-y-6">
                  <Card>
                    <CardHeader>
                      <CardTitle>Course Completion Analytics</CardTitle>
                    </CardHeader>
                    <CardContent className="h-52">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={data.enrollments.map((e) => ({
                            name: e.title.slice(0, 14),
                            progress: Math.round(Number(e.progress_percent)),
                          }))}
                        >
                          <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                          <XAxis dataKey="name" fontSize={11} />
                          <YAxis domain={[0, 100]} fontSize={11} />
                          <Tooltip />
                          <Bar dataKey="progress" fill="#06b6d4" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>

                  <Card className="p-5 space-y-3">
                    <h3 className="font-bold flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-cyan-500" />
                      Smart Next Course Recommendations
                    </h3>
                    {data.recommendedCourses.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        Complete your current prerequisite courses to unlock next-level recommendations.
                      </p>
                    ) : (
                      data.recommendedCourses.slice(0, 3).map((rec) => (
                        <div
                          key={rec.recommended_course_id}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1.5"
                        >
                          <div className="flex items-center justify-between">
                            <Badge variant="purple">{rec.relationship_type.toUpperCase()}</Badge>
                            <span className="text-xs font-bold">{formatCurrency(rec.fee_amount)}</span>
                          </div>
                          <p className="font-bold text-sm">{rec.title}</p>
                          <p className="text-xs text-slate-500">{rec.benefit_summary}</p>
                          <Link href={`/courses/${rec.slug}`}>
                            <Button size="sm" variant="outline" className="mt-1">
                              View Prerequisites & Enroll →
                            </Button>
                          </Link>
                        </div>
                      ))
                    )}
                  </Card>
                </div>
              </div>
            </div>
          )}

          {/* COURSES & EXAMS */}
          {tab === "courses" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {data.enrollments.map((enr) => (
                  <Card key={enr.id} className="p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-lg">{enr.title}</h3>
                      <Badge variant="cyan">{Math.round(Number(enr.progress_percent))}%</Badge>
                    </div>
                    <p className="text-xs text-slate-500">
                      Mentor: {enr.mentor_name || "Pending Admin Assignment"}
                    </p>
                    <Link href={`/student/courses/${enr.slug}`}>
                      <Button className="w-full">
                        {Number(enr.progress_percent) > 0
                          ? "Continue Learning (Modules & Quizzes) →"
                          : "Start Learning (Modules & Quizzes) →"}
                      </Button>
                    </Link>
                  </Card>
                ))}
              </div>

              <Card className="p-6 space-y-3">
                <h3 className="font-bold text-lg">Browse & Wishlist Courses</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {data.catalogCourses.map((c) => {
                    const wished = data.wishlist.some((w) => w.course_id === c.id);
                    const enrolled = data.enrollments.some(
                      (enr) =>
                        enr.course_id === c.id &&
                        ["active", "completed"].includes(enr.status)
                    );
                    return (
                      <div
                        key={c.id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-3"
                      >
                        <div>
                          <p className="font-bold text-sm">{c.title}</p>
                          <p className="text-xs text-slate-500">
                            {c.duration} • {formatCurrency(c.fee_amount)}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          {enrolled ? (
                            <Link href={`/student/courses/${c.slug}`} className="flex-1">
                              <Button size="sm" variant="cyan" className="w-full">
                                Start Learning →
                              </Button>
                            </Link>
                          ) : (
                            <Link href={`/registration?course=${c.slug}`} className="flex-1">
                              <Button size="sm" className="w-full">Enroll</Button>
                            </Link>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              studentAction(
                                { action: "toggle_wishlist", courseId: c.id },
                                wished ? "Removed from Wishlist" : "Added to Wishlist"
                              )
                            }
                          >
                            <Heart className={`h-4 w-4 ${wished ? "fill-rose-500 text-rose-500" : ""}`} />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            </div>
          )}

          {/* INTERNSHIPS */}
          {tab === "internships" && (
            <div className="space-y-6">
              {data.myInternships.length > 0 && (
                <Card className="p-6 space-y-4">
                  <h3 className="font-bold text-lg">My Internship Applications & Active Projects</h3>
                  {data.myInternships.map((mi) => (
                    <div
                      key={mi.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="font-bold">{mi.title}</h4>
                          <p className="text-xs text-slate-500">{mi.duration}</p>
                        </div>
                        <Badge variant={mi.application_status === "approved" ? "success" : "warning"}>
                          {mi.application_status}
                        </Badge>
                      </div>
                      {mi.application_status === "approved" && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <Input
                            placeholder="Project GitHub / Demo URL"
                            value={
                              projectForm.internshipId === mi.internship_id
                                ? projectForm.projectUrl
                                : mi.project_submission_url || ""
                            }
                            onChange={(e) =>
                              setProjectForm({
                                ...projectForm,
                                internshipId: mi.internship_id,
                                projectUrl: e.target.value,
                              })
                            }
                          />
                          <Input
                            placeholder="Project Summary Notes"
                            value={
                              projectForm.internshipId === mi.internship_id
                                ? projectForm.projectNotes
                                : ""
                            }
                            onChange={(e) =>
                              setProjectForm({
                                ...projectForm,
                                internshipId: mi.internship_id,
                                projectNotes: e.target.value,
                              })
                            }
                          />
                          <Button
                            size="sm"
                            onClick={() =>
                              studentAction(
                                {
                                  action: "submit_internship_project",
                                  internshipId: mi.internship_id,
                                  projectUrl: projectForm.projectUrl,
                                  projectNotes: projectForm.projectNotes,
                                },
                                "Project Submitted"
                              )
                            }
                          >
                            Submit Project
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </Card>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {data.internships.map((intp) => (
                  <Card key={intp.id} className="p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <Badge variant="purple">{intp.internship_type.replace("_", " ").toUpperCase()}</Badge>
                      <span className="font-bold text-sm">{formatCurrency(intp.fee_amount)}</span>
                    </div>
                    <h4 className="font-bold text-lg">{intp.title}</h4>
                    <p className="text-xs text-slate-600 dark:text-slate-400">{intp.description}</p>
                    <Textarea
                      placeholder="Why would you like to join this internship?"
                      value={internMotivation[intp.id] || ""}
                      onChange={(e) =>
                        setInternMotivation({ ...internMotivation, [intp.id]: e.target.value })
                      }
                    />
                    <Button
                      size="sm"
                      onClick={() =>
                        studentAction(
                          {
                            action: "apply_internship",
                            internshipId: intp.id,
                            motivation:
                              internMotivation[intp.id] ||
                              "Excited to build real industry projects with Grindit Up mentors.",
                          },
                          "Application Submitted"
                        )
                      }
                    >
                      Apply for Internship
                    </Button>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* WORKSHOPS */}
          {tab === "workshops" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {data.workshops.map((w) => {
                const reg = data.myWorkshops.find((mw) => mw.workshop_id === w.id);
                return (
                  <Card key={w.id} className="p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <Badge variant="cyan">{w.mode.toUpperCase()}</Badge>
                      <span className="font-bold text-sm">{formatCurrency(w.fee_amount)}</span>
                    </div>
                    <h3 className="font-bold text-lg">{w.title}</h3>
                    <p className="text-xs text-slate-500">
                      Speaker: {w.speaker_name} • {formatDate(w.workshop_date)}
                    </p>
                    {reg ? (
                      <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 p-3 text-xs flex items-center justify-between">
                        <span className="font-bold text-emerald-700 dark:text-emerald-300">
                          Registered ({reg.attendance_status})
                        </span>
                        {reg.meeting_link && (
                          <a
                            href={reg.meeting_link}
                            target="_blank"
                            rel="noreferrer"
                            className="text-cyan-600 underline"
                          >
                            Join Link →
                          </a>
                        )}
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() =>
                          studentAction(
                            { action: "register_workshop", workshopId: w.id },
                            "Workshop Registered"
                          )
                        }
                      >
                        Register Now
                      </Button>
                    )}
                  </Card>
                );
              })}
            </div>
          )}

          {/* MENTORS & MEETINGS */}
          {tab === "mentors" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="p-6 space-y-4">
                <h3 className="font-bold text-lg">Book a 1:1 Mentor Meeting Slot</h3>
                <Select
                  value={meetingForm.mentorId}
                  onChange={(e) => setMeetingForm({ ...meetingForm, mentorId: e.target.value })}
                >
                  {data.mentors.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.display_name} — {m.specialization} ({m.availability_status})
                    </option>
                  ))}
                </Select>
                <Input
                  type="datetime-local"
                  value={meetingForm.scheduledAt}
                  onChange={(e) => setMeetingForm({ ...meetingForm, scheduledAt: e.target.value })}
                />
                <Input
                  placeholder="Discussion topic (e.g. Portfolio review / Module 4 doubts)"
                  value={meetingForm.topic}
                  onChange={(e) => setMeetingForm({ ...meetingForm, topic: e.target.value })}
                />
                <Button
                  onClick={() => {
                    if (!meetingForm.scheduledAt || !meetingForm.topic) {
                      toast({ type: "error", title: "Pick date/time and topic" });
                      return;
                    }
                    studentAction(
                      { action: "book_mentor_meeting", ...meetingForm },
                      "Meeting Slot Requested"
                    );
                  }}
                >
                  Request Mentor Slot
                </Button>
              </Card>

              <Card className="p-6 space-y-3">
                <h3 className="font-bold text-lg">Scheduled & Past Mentor Sessions</h3>
                {data.meetings.length === 0 ? (
                  <EmptyState
                    title="No meetings scheduled yet"
                    description="Book a 1:1 slot with your assigned mentor for code reviews and career advice."
                  />
                ) : (
                  data.meetings.map((m) => (
                    <div
                      key={m.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-bold text-sm">{m.topic}</p>
                        <p className="text-slate-500">
                          Mentor: {m.mentor_name} • {formatDate(m.scheduled_at)}
                        </p>
                      </div>
                      <Badge variant={m.status === "confirmed" ? "success" : "warning"}>
                        {m.status}
                      </Badge>
                    </div>
                  ))
                )}
              </Card>
            </div>
          )}

          {/* CERTIFICATES */}
          {tab === "certificates" && (
            <div className="space-y-4">
              {data.certificates.length === 0 ? (
                <EmptyState
                  title="No certificates issued yet"
                  description="Complete all modules, pass main exams with >=75%, and complete required assignments to earn your QR-verified PDF certificate."
                />
              ) : (
                data.certificates.map((cert) => (
                  <Card key={cert.id} className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <code className="font-mono font-bold text-sm">{cert.certificate_code}</code>
                        <Badge variant={cert.status === "valid" ? "success" : "warning"}>
                          {cert.status}
                        </Badge>
                      </div>
                      <h3 className="font-bold text-lg mt-1">{cert.program_title}</h3>
                      <p className="text-xs text-slate-500">Issued on {cert.issue_date}</p>
                    </div>
                    <div className="flex gap-2">
                      <a href={`/verify/${cert.certificate_code}`} target="_blank" rel="noreferrer">
                        <Button size="sm" variant="outline">
                          <ExternalLink className="h-3.5 w-3.5" /> Verify QR URL
                        </Button>
                      </a>
                      {cert.status === "valid" && (
                        <a href={`/api/certificates/${cert.certificate_code}/pdf`}>
                          <Button size="sm" variant="primary">
                            <Download className="h-3.5 w-3.5" /> Download PDF
                          </Button>
                        </a>
                      )}
                    </div>
                  </Card>
                ))
              )}
            </div>
          )}

          {/* PORTFOLIO & GAMIFICATION */}
          {tab === "portfolio" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <Card className="lg:col-span-7 p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-lg">Student Public Portfolio Settings</h3>
                  {data.portfolio && (
                    <Link href={`/portfolio/${data.portfolio.slug}`} target="_blank">
                      <Button size="sm" variant="outline">
                        Open Public Link →
                      </Button>
                    </Link>
                  )}
                </div>
                <Input
                  placeholder="Headline"
                  value={portfolioForm.headline}
                  onChange={(e) => setPortfolioForm({ ...portfolioForm, headline: e.target.value })}
                />
                <Textarea
                  placeholder="Bio / Summary"
                  value={portfolioForm.summary}
                  onChange={(e) => setPortfolioForm({ ...portfolioForm, summary: e.target.value })}
                />
                <Input
                  placeholder="Skills (comma-separated: React, TypeScript, PostgreSQL)"
                  value={portfolioForm.skillsCsv}
                  onChange={(e) => setPortfolioForm({ ...portfolioForm, skillsCsv: e.target.value })}
                />
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={portfolioForm.isPublic}
                    onChange={(e) => setPortfolioForm({ ...portfolioForm, isPublic: e.target.checked })}
                  />
                  Make my portfolio publicly visible via shareable link
                </label>
                <Button
                  onClick={() =>
                    studentAction(
                      {
                        action: "update_portfolio",
                        headline: portfolioForm.headline,
                        summary: portfolioForm.summary,
                        skills: portfolioForm.skillsCsv
                          .split(",")
                          .map((s) => s.trim())
                          .filter(Boolean),
                        isPublic: portfolioForm.isPublic,
                      },
                      "Portfolio Saved"
                    )
                  }
                >
                  Save Portfolio
                </Button>
              </Card>

              <Card className="lg:col-span-5 p-6 space-y-4">
                <h3 className="font-bold text-lg flex items-center gap-2">
                  <Trophy className="h-5 w-5 text-amber-500" />
                  Grindit Up Leaderboard & Badges
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {(data.profile.badges || []).map((b) => (
                    <Badge key={b} variant="cyan">★ {b}</Badge>
                  ))}
                </div>
                <div className="space-y-2 pt-2">
                  {data.leaderboard.map((l, idx) => (
                    <div
                      key={l.full_name}
                      className="flex items-center justify-between rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 text-xs"
                    >
                      <span className="font-bold">
                        #{idx + 1} {l.full_name}
                      </span>
                      <span className="font-mono font-bold text-violet-600 dark:text-cyan-400">
                        {l.skill_points} pts • {l.learning_streak}d streak
                      </span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}

          {/* CAREERS & WISHLIST */}
          {tab === "careers" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {data.careers.map((job) => (
                  <Card key={job.id} className="p-5 space-y-3">
                    <Badge variant="purple">{job.job_type.replace("_", " ").toUpperCase()}</Badge>
                    <h3 className="font-bold text-base">{job.title}</h3>
                    <p className="text-xs text-slate-500">
                      {job.company_name} • {job.location} • {job.salary_range}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">{job.description}</p>
                    <div className="flex flex-wrap gap-1">
                      {(job.skills_required || []).map((sk) => (
                        <Badge key={sk}>{sk}</Badge>
                      ))}
                    </div>
                  </Card>
                ))}
              </div>

              <Card className="p-6 space-y-3">
                <h3 className="font-bold text-lg">Saved Wishlist</h3>
                {data.wishlist.length === 0 ? (
                  <p className="text-xs text-slate-500">No courses saved in your wishlist yet.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {data.wishlist.map((w) => {
                      const enrolled = data.enrollments.some(
                        (enr) =>
                          enr.course_id === w.course_id &&
                          ["active", "completed"].includes(enr.status)
                      );
                      return (
                        <div key={w.id} className="flex items-center justify-between rounded-xl border p-3 text-sm">
                          <div>
                            <p className="font-bold">{w.title}</p>
                            <p className="text-xs text-slate-500">{w.duration} • {formatCurrency(w.fee_amount)}</p>
                          </div>
                          {enrolled ? (
                            <Link href={`/student/courses/${w.slug}`}>
                              <Button size="sm" variant="cyan">Start Learning →</Button>
                            </Link>
                          ) : (
                            <Link href={`/registration?course=${w.slug}`}>
                              <Button size="sm">Enroll</Button>
                            </Link>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </Card>
            </div>
          )}

          {/* HELPDESK */}
          {tab === "support" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="p-6 space-y-3">
                <h3 className="font-bold text-lg">Submit Helpdesk Ticket</h3>
                <Input
                  placeholder="Subject"
                  value={ticketForm.subject}
                  onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })}
                />
                <Select
                  value={ticketForm.priority}
                  onChange={(e) => setTicketForm({ ...ticketForm, priority: e.target.value })}
                >
                  <option value="low">Low Priority</option>
                  <option value="medium">Medium Priority</option>
                  <option value="high">High Priority</option>
                </Select>
                <Textarea
                  placeholder="Describe your issue or query..."
                  value={ticketForm.description}
                  onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })}
                />
                <Button
                  onClick={async () => {
                    const ok = await studentAction(
                      { action: "create_ticket", ...ticketForm },
                      "Ticket Created"
                    );
                    if (ok)
                      setTicketForm({ subject: "", category: "general", priority: "medium", description: "" });
                  }}
                >
                  Submit Support Request
                </Button>
              </Card>

              <Card className="p-6 space-y-3">
                <h3 className="font-bold text-lg">My Support Tickets</h3>
                {data.tickets.map((t) => (
                  <div key={t.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm">{t.subject}</span>
                      <Badge variant={t.status === "resolved" ? "success" : "warning"}>{t.status}</Badge>
                    </div>
                    <p className="text-slate-500">Priority: {t.priority}</p>
                  </div>
                ))}
              </Card>
            </div>
          )}

          {/* NOTIFICATIONS */}
          {tab === "notifications" && (
            <Card className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-lg">Recent Notifications</h3>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    studentAction({ action: "mark_notifications_read" }, "Notifications Cleared")
                  }
                >
                  Mark All Read
                </Button>
              </div>
              {data.notifications.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-xl border p-4 text-sm ${
                    n.is_read
                      ? "border-slate-200 dark:border-slate-800 opacity-75"
                      : "border-cyan-400 bg-cyan-50/40 dark:bg-cyan-950/20"
                  }`}
                >
                  <p className="font-bold">{n.title}</p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{n.message}</p>
                </div>
              ))}
            </Card>
          )}
        </div>
      ) : null}
    </PortalShell>
  );
}
