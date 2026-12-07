"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Award,
  Bell,
  BookOpen,
  Briefcase,
  Calendar,
  CheckCircle2,
  FileText,
  GraduationCap,
  LayoutDashboard,
  MapPin,
  Search,
  Users,
  Video,
} from "lucide-react";
import { PortalShell, type PortalNavItem } from "@/components/layouts/PortalShell";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { VideoUploader } from "@/components/ui/video-uploader";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { formatDate } from "@/lib/utils";
import type { SessionUser } from "@/types";

interface FacultyData {
  stats: {
    assignedCourses: number;
    assignedInternships: number;
    upcomingWorkshops: number;
    activeModules: number;
    enrolledStudents: number;
  };
  courses: Array<{
    id: string;
    course_code: string;
    title: string;
    duration: string;
    status: string;
    enrolled_count: number;
  }>;
  modules: Array<{ id: string; course_id: string; module_order: number; title: string; course_title: string }>;
  assignments: Array<{ id: string; title: string; course_title: string; submission_count: number; due_date: string | null }>;
  internships: Array<{ id: string; title: string; internship_type: string; duration: string; project_brief: string | null; status: string }>;
  internEnrollments: Array<{
    id: string;
    internship_title: string;
    student_name: string;
    student_email: string;
    project_submission_url: string | null;
    progress_percent: string;
    status: string;
  }>;
  workshops: Array<{ id: string; title: string; speaker_name: string; workshop_date: string; mode: string; meeting_link: string | null }>;
  workshopRegistrations: Array<{
    id: string;
    workshop_title: string;
    student_name: string;
    attendance_status: string;
  }>;
  students: Array<{
    enrollment_id?: string;
    id: string;
    course_id?: string;
    full_name: string;
    email: string;
    phone?: string | null;
    course_title: string;
    course_code?: string;
    progress_percent: string;
    status?: string;
    enrolled_at?: string | null;
    college_name?: string | null;
    roll_number?: string | null;
    place?: string | null;
    state?: string | null;
    academic_year?: string | null;
    current_semester?: string | null;
    skill_points?: number | null;
    learning_streak?: number | null;
    assigned_mentor_name?: string | null;
    certificate_code?: string | null;
    modules_completed?: number;
    total_modules?: number;
    lessons_completed?: number;
    total_lessons?: number;
    quizzes_passed?: number;
    total_quizzes?: number;
    assignments_submitted?: number;
    assignments_approved?: number;
    total_assignments?: number;
    final_exam_passed?: boolean;
    final_exam_score?: number | null;
    module_breakdown?: Array<{
      moduleId: string;
      moduleOrder: number;
      weekNumber: number;
      title: string;
      lessonsDone: number;
      totalLessons: number;
      quizPassed: boolean | null;
      bestQuizScore: number | null;
      completed: boolean;
    }>;
  }>;
  notifications: Array<{ id: string; title: string; message: string; is_read: boolean }>;
}

export function FacultyPortalClient({ user }: { user: SessionUser }) {
  const { toast } = useToast();
  const [tab, setTab] = useState("overview");
  const [data, setData] = useState<FacultyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [learnerSearch, setLearnerSearch] = useState("");
  const [learnerCourseFilter, setLearnerCourseFilter] = useState("all");
  const [selectedLearner, setSelectedLearner] = useState<FacultyData["students"][number] | null>(null);

  const [modForm, setModForm] = useState({ courseId: "", title: "", description: "" });
  const [lessonForm, setLessonForm] = useState({ moduleId: "", title: "", lessonType: "video", videoUrl: "", textContent: "" });
  const [matForm, setMatForm] = useState({ courseId: "", moduleId: "", title: "", fileUrl: "" });
  const [assignForm, setAssignForm] = useState({ courseId: "", title: "", description: "", dueDate: "" });
  const [wsForm, setWsForm] = useState({ title: "", description: "", workshopDate: "", mode: "online", meetingLink: "" });
  const [internFeedback, setInternFeedback] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/faculty/overview", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load faculty teaching data");
      setData(json);
      if (json.courses?.[0]) {
        const cid = json.courses[0].id;
        setModForm((p) => ({ ...p, courseId: p.courseId || cid }));
        setMatForm((p) => ({ ...p, courseId: p.courseId || cid }));
        setAssignForm((p) => ({ ...p, courseId: p.courseId || cid }));
      }
      if (json.modules?.[0]) {
        const mid = json.modules[0].id;
        setLessonForm((p) => ({ ...p, moduleId: p.moduleId || mid }));
        setMatForm((p) => ({ ...p, moduleId: p.moduleId || mid }));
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

  const facultyAction = async (payload: unknown, title: string) => {
    const res = await fetch("/api/faculty/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      toast({ type: "error", title: "Failed", description: json.error });
      return false;
    }
    toast({ type: "success", title, description: json.message });
    await loadData();
    return true;
  };

  const navItems: PortalNavItem[] = [
    { id: "overview", label: "Teaching Overview", icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: "courses", label: "Skill Courses & Content", icon: <Video className="h-4 w-4" /> },
    { id: "assignments", label: "Course Assignments", icon: <FileText className="h-4 w-4" /> },
    { id: "internships", label: "Internships Teaching", icon: <Briefcase className="h-4 w-4" /> },
    { id: "workshops", label: "Workshops & Sessions", icon: <Calendar className="h-4 w-4" /> },
    { id: "students", label: "Enrolled Learners", icon: <Users className="h-4 w-4" /> },
    { id: "notifications", label: "Notifications", icon: <Bell className="h-4 w-4" /> },
  ];

  return (
    <PortalShell
      user={user}
      portalLabel="Faculty Teaching Portal"
      navItems={navItems}
      activeTab={tab}
      onTabChange={setTab}
    >
      {loading && !data ? (
        <LoadingState label="Loading Faculty Teaching Portal..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : data ? (
        <div className="space-y-6">
          {tab === "overview" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-extrabold">Faculty Teaching Studio — {user.full_name}</h2>
                <p className="text-xs text-slate-500">
                  Teach skill courses, deliver internships, and conduct live technical workshops.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                {[
                  { label: "Skill Courses", val: data.stats.assignedCourses },
                  { label: "Internships Taught", val: data.stats.assignedInternships },
                  { label: "Workshops", val: data.stats.upcomingWorkshops },
                  { label: "Course Modules", val: data.stats.activeModules },
                  { label: "Enrolled Learners", val: data.stats.enrolledStudents },
                ].map((k) => (
                  <Card key={k.label} className="p-4">
                    <p className="text-xs text-slate-500">{k.label}</p>
                    <p className="text-2xl font-extrabold mt-1">{k.val}</p>
                  </Card>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {data.courses.length === 0 ? (
                  <EmptyState
                    title="No assigned skill courses yet"
                    description="Admin will assign skill courses for you to teach and publish modules."
                  />
                ) : (
                  data.courses.map((c) => (
                    <Card key={c.id} className="p-5 flex items-center justify-between">
                      <div>
                        <Badge variant="cyan">{c.course_code}</Badge>
                        <h3 className="font-bold mt-1">{c.title}</h3>
                        <p className="text-xs text-slate-500">{c.duration} • {c.enrolled_count} enrolled</p>
                      </div>
                      <BookOpen className="h-6 w-6 text-violet-600" />
                    </Card>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === "courses" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <Card className="p-5 space-y-3">
                <h3 className="font-bold">1. Add Course Module</h3>
                <Select
                  value={modForm.courseId}
                  onChange={(e) => setModForm({ ...modForm, courseId: e.target.value })}
                >
                  <option value="">Select Assigned Course</option>
                  {data.courses.map((c) => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </Select>
                <Input
                  placeholder="Module Title"
                  value={modForm.title}
                  onChange={(e) => setModForm({ ...modForm, title: e.target.value })}
                />
                <Textarea
                  placeholder="Module Description"
                  value={modForm.description}
                  onChange={(e) => setModForm({ ...modForm, description: e.target.value })}
                />
                <Button
                  size="sm"
                  onClick={() => facultyAction({ action: "create_module", ...modForm }, "Module Added")}
                >
                  Create Module
                </Button>
              </Card>

              <Card className="p-5 space-y-3">
                <h3 className="font-bold">2. Deliver Video / Live Lecture</h3>
                <Select
                  value={lessonForm.moduleId}
                  onChange={(e) => setLessonForm({ ...lessonForm, moduleId: e.target.value })}
                >
                  <option value="">Select Module</option>
                  {data.modules.map((m) => (
                    <option key={m.id} value={m.id}>{m.course_title} — {m.title}</option>
                  ))}
                </Select>
                <Input
                  placeholder="Lecture Title"
                  value={lessonForm.title}
                  onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })}
                />
                <Select
                  value={lessonForm.lessonType}
                  onChange={(e) => setLessonForm({ ...lessonForm, lessonType: e.target.value })}
                >
                  <option value="video">Recorded Video Lecture</option>
                  <option value="live">Live Teaching Session</option>
                  <option value="lab">Guided Lab</option>
                </Select>
                <VideoUploader
                  label={
                    lessonForm.lessonType === "live"
                      ? "Live Session Link or Local Video"
                      : "Lecture Video (Upload Local or Link)"
                  }
                  value={lessonForm.videoUrl}
                  onChange={(url) =>
                    setLessonForm({ ...lessonForm, videoUrl: url })
                  }
                  placeholder="Video / Live Link"
                  isLiveSession={lessonForm.lessonType === "live"}
                />
                <Button
                  size="sm"
                  onClick={async () => {
                    const ok = await facultyAction(
                      { action: "create_lesson", ...lessonForm },
                      "Lecture Added"
                    );
                    if (ok) {
                      setLessonForm((p) => ({ ...p, title: "", videoUrl: "" }));
                    }
                  }}
                >
                  Publish Lecture
                </Button>
              </Card>

              <Card className="p-5 space-y-3">
                <h3 className="font-bold">3. Upload Teaching PDF Notes</h3>
                <Select
                  value={matForm.courseId}
                  onChange={(e) => setMatForm({ ...matForm, courseId: e.target.value })}
                >
                  <option value="">Select Course</option>
                  {data.courses.map((c) => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </Select>
                <Select
                  value={matForm.moduleId}
                  onChange={(e) => setMatForm({ ...matForm, moduleId: e.target.value })}
                >
                  <option value="">Select Module</option>
                  {data.modules.map((m) => (
                    <option key={m.id} value={m.id}>{m.title}</option>
                  ))}
                </Select>
                <Input
                  placeholder="Material Title"
                  value={matForm.title}
                  onChange={(e) => setMatForm({ ...matForm, title: e.target.value })}
                />
                <Input
                  placeholder="PDF URL (optional)"
                  value={matForm.fileUrl}
                  onChange={(e) => setMatForm({ ...matForm, fileUrl: e.target.value })}
                />
                <Button
                  size="sm"
                  onClick={() => facultyAction({ action: "add_material", ...matForm }, "Material Uploaded")}
                >
                  Upload PDF
                </Button>
              </Card>
            </div>
          )}

          {tab === "assignments" && (
            <div className="space-y-5">
              <Card className="p-6 space-y-3">
                <h3 className="font-bold text-lg">Create Course Assignment (For Mentor Tracking)</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Select
                    value={assignForm.courseId}
                    onChange={(e) => setAssignForm({ ...assignForm, courseId: e.target.value })}
                  >
                    <option value="">Select Course</option>
                    {data.courses.map((c) => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </Select>
                  <Input
                    placeholder="Assignment Title"
                    value={assignForm.title}
                    onChange={(e) => setAssignForm({ ...assignForm, title: e.target.value })}
                  />
                  <Input
                    type="date"
                    value={assignForm.dueDate}
                    onChange={(e) => setAssignForm({ ...assignForm, dueDate: e.target.value })}
                  />
                </div>
                <Textarea
                  placeholder="Instructions..."
                  value={assignForm.description}
                  onChange={(e) => setAssignForm({ ...assignForm, description: e.target.value })}
                />
                <Button
                  size="sm"
                  onClick={() => facultyAction({ action: "create_assignment", ...assignForm }, "Assignment Created")}
                >
                  Publish Assignment
                </Button>
              </Card>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {data.assignments.map((a) => (
                  <Card key={a.id} className="p-4">
                    <h4 className="font-bold">{a.title}</h4>
                    <p className="text-xs text-slate-500 mt-1">
                      {a.course_title} • Submissions: {a.submission_count} • Due: {formatDate(a.due_date)}
                    </p>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {tab === "internships" && (
            <div className="space-y-5">
              <h3 className="font-bold text-lg">Assigned Internship Programs & Intern Projects</h3>
              {data.internships.length === 0 ? (
                <EmptyState
                  title="No internships assigned yet"
                  description="Internships assigned by Admin for you to teach will appear here."
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {data.internships.map((ip) => (
                    <Card key={ip.id} className="p-5 space-y-2">
                      <Badge variant="purple">{ip.internship_type.replace("_", " ").toUpperCase()}</Badge>
                      <h4 className="font-bold">{ip.title}</h4>
                      <p className="text-xs text-slate-500">{ip.duration} • {ip.project_brief}</p>
                    </Card>
                  ))}
                </div>
              )}

              {data.internEnrollments.map((ie) => (
                <Card key={ie.id} className="p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-bold text-sm">{ie.student_name} — {ie.internship_title}</p>
                      <p className="text-xs text-slate-500">{ie.student_email}</p>
                    </div>
                    <Badge variant={ie.status === "completed" ? "success" : "cyan"}>{ie.status}</Badge>
                  </div>
                  <div className="flex gap-2">
                    <Input
                      placeholder="Teaching feedback on internship project..."
                      value={internFeedback[ie.id] || ""}
                      onChange={(e) => setInternFeedback({ ...internFeedback, [ie.id]: e.target.value })}
                    />
                    <Button
                      size="sm"
                      onClick={() =>
                        facultyAction(
                          {
                            action: "review_intern_project",
                            enrollmentId: ie.id,
                            mentorFeedback: internFeedback[ie.id] || "Great sprint deliverable!",
                            progressPercent: 100,
                            status: "completed",
                          },
                          "Intern Project Completed"
                        )
                      }
                    >
                      Approve & Complete
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {tab === "workshops" && (
            <div className="space-y-5">
              <Card className="p-6 space-y-3">
                <h3 className="font-bold text-lg">Schedule & Teach a Workshop</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Input
                    placeholder="Workshop Title"
                    value={wsForm.title}
                    onChange={(e) => setWsForm({ ...wsForm, title: e.target.value })}
                  />
                  <Input
                    type="datetime-local"
                    value={wsForm.workshopDate}
                    onChange={(e) => setWsForm({ ...wsForm, workshopDate: e.target.value })}
                  />
                  <Select
                    value={wsForm.mode}
                    onChange={(e) => setWsForm({ ...wsForm, mode: e.target.value })}
                  >
                    <option value="online">Online</option>
                    <option value="hybrid">Hybrid</option>
                    <option value="offline">Offline</option>
                  </Select>
                </div>
                <Textarea
                  placeholder="Workshop curriculum..."
                  value={wsForm.description}
                  onChange={(e) => setWsForm({ ...wsForm, description: e.target.value })}
                />
                <Button
                  size="sm"
                  onClick={() => facultyAction({ action: "create_workshop", ...wsForm }, "Workshop Scheduled")}
                >
                  Schedule Workshop
                </Button>
              </Card>

              <Card className="p-6 space-y-3">
                <h3 className="font-bold text-lg">Workshop Attendance</h3>
                {data.workshopRegistrations.length === 0 ? (
                  <p className="text-xs text-slate-500">No workshop registrations yet.</p>
                ) : (
                  data.workshopRegistrations.map((wr) => (
                    <div key={wr.id} className="flex items-center justify-between border rounded-xl p-3 text-xs">
                      <div>
                        <p className="font-bold">{wr.student_name} — {wr.workshop_title}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={wr.attendance_status === "attended" ? "success" : "warning"}>
                          {wr.attendance_status}
                        </Badge>
                        {wr.attendance_status !== "attended" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              facultyAction(
                                {
                                  action: "mark_workshop_attendance",
                                  registrationId: wr.id,
                                  attendanceStatus: "attended",
                                },
                                "Marked Attended"
                              )
                            }
                          >
                            Mark Attended
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </Card>
            </div>
          )}

          {tab === "students" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-extrabold flex items-center gap-2">
                    <Users className="h-5 w-5 text-[#2F71E3]" />
                    Enrolled Learners ({data.students.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Click any learner row to inspect completed modules, lessons, quiz scores, assignments, and academic profile.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <div className="relative">
                    <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-3" />
                    <Input
                      placeholder="Search learner or email..."
                      value={learnerSearch}
                      onChange={(e) => setLearnerSearch(e.target.value)}
                      className="pl-8 h-9 w-52 text-xs"
                    />
                  </div>
                  <Select
                    value={learnerCourseFilter}
                    onChange={(e) => setLearnerCourseFilter(e.target.value)}
                    className="h-9 w-52 text-xs"
                  >
                    <option value="all">All My Courses</option>
                    {data.courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title} ({c.enrolled_count})
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <Card className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-left text-xs uppercase text-slate-500">
                    <tr>
                      <th className="p-4">Learner</th>
                      <th className="p-4">Email</th>
                      <th className="p-4">Skill Course</th>
                      <th className="p-4">Modules Completed</th>
                      <th className="p-4">Quizzes</th>
                      <th className="p-4">Progress</th>
                      <th className="p-4 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {data.students
                      .filter((st) => {
                        if (learnerCourseFilter !== "all" && st.course_id !== learnerCourseFilter) {
                          return false;
                        }
                        const q = learnerSearch.trim().toLowerCase();
                        if (!q) return true;
                        return (
                          st.full_name.toLowerCase().includes(q) ||
                          st.email.toLowerCase().includes(q) ||
                          st.course_title.toLowerCase().includes(q)
                        );
                      })
                      .map((st, idx) => (
                        <tr
                          key={`${st.enrollment_id || st.id}-${idx}`}
                          onClick={() => setSelectedLearner(st)}
                          className="cursor-pointer hover:bg-blue-50/50 dark:hover:bg-slate-800/60 transition-colors"
                        >
                          <td className="p-4 font-semibold">{st.full_name}</td>
                          <td className="p-4 text-slate-500">{st.email}</td>
                          <td className="p-4">{st.course_title}</td>
                          <td className="p-4">
                            <Badge
                              variant={
                                (st.total_modules ?? 0) > 0 &&
                                (st.modules_completed ?? 0) >= (st.total_modules ?? 0)
                                  ? "success"
                                  : "cyan"
                              }
                            >
                              {st.modules_completed ?? 0} / {st.total_modules ?? 0} Modules
                            </Badge>
                          </td>
                          <td className="p-4 text-xs font-medium">
                            {st.quizzes_passed ?? 0} / {st.total_quizzes ?? 0} passed
                          </td>
                          <td className="p-4 font-bold">
                            {Math.round(Number(st.progress_percent))}%
                          </td>
                          <td className="p-4 text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedLearner(st);
                              }}
                            >
                              View Details
                            </Button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </Card>
            </div>
          )}

          {tab === "notifications" && (
            <Card className="p-6 space-y-3">
              <h3 className="font-bold text-lg">Faculty Notifications</h3>
              {data.notifications.map((n) => (
                <div key={n.id} className="rounded-xl border p-3 text-xs">
                  <p className="font-bold">{n.title}</p>
                  <p className="text-slate-500 mt-0.5">{n.message}</p>
                </div>
              ))}
            </Card>
          )}
        </div>
      ) : null}

      {selectedLearner && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Learner Progress Details"
          onClick={() => setSelectedLearner(null)}
        >
          <Card
            className="w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 p-5 border-b border-[var(--border)]">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="cyan">{selectedLearner.course_code || "COURSE"}</Badge>
                  <Badge
                    variant={
                      selectedLearner.status === "completed" ? "success" : "default"
                    }
                  >
                    {(selectedLearner.status || "active").toUpperCase()}
                  </Badge>
                  {selectedLearner.certificate_code && (
                    <Badge variant="success">
                      <Award className="h-3 w-3 mr-1" />
                      Cert: {selectedLearner.certificate_code}
                    </Badge>
                  )}
                </div>
                <h3 className="text-xl font-extrabold">{selectedLearner.full_name}</h3>
                <p className="text-xs text-slate-500">
                  {selectedLearner.email}
                  {selectedLearner.phone ? ` • ${selectedLearner.phone}` : ""} • Course:{" "}
                  <strong>{selectedLearner.course_title}</strong>
                  {selectedLearner.enrolled_at
                    ? ` • Enrolled ${formatDate(selectedLearner.enrolled_at)}`
                    : ""}
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={() => setSelectedLearner(null)}>
                Close
              </Button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              {/* Progress KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                  <p className="text-[11px] text-slate-500">Modules Completed</p>
                  <p className="text-lg font-extrabold text-[#2F71E3] mt-0.5">
                    {selectedLearner.modules_completed ?? 0} / {selectedLearner.total_modules ?? 0}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                  <p className="text-[11px] text-slate-500">Lessons / Topics</p>
                  <p className="text-lg font-extrabold mt-0.5">
                    {selectedLearner.lessons_completed ?? 0} / {selectedLearner.total_lessons ?? 0}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                  <p className="text-[11px] text-slate-500">Weekly Quizzes Passed</p>
                  <p className="text-lg font-extrabold text-emerald-600 mt-0.5">
                    {selectedLearner.quizzes_passed ?? 0} / {selectedLearner.total_quizzes ?? 0}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                  <p className="text-[11px] text-slate-500">Final Exam / Assignments</p>
                  <p className="text-sm font-extrabold mt-1">
                    {selectedLearner.final_exam_passed
                      ? `Final: ${selectedLearner.final_exam_score ?? 100}% ✔`
                      : selectedLearner.final_exam_score !== null &&
                          selectedLearner.final_exam_score !== undefined
                        ? `Final: ${selectedLearner.final_exam_score}%`
                        : "Final: Pending"}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Assignments: {selectedLearner.assignments_submitted ?? 0}/
                    {selectedLearner.total_assignments ?? 0} submitted
                  </p>
                </div>
              </div>

              {/* Progress bar */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold">Overall Course Completion</span>
                  <span className="font-extrabold">
                    {Math.round(Number(selectedLearner.progress_percent))}%
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#2F71E3] to-cyan-500"
                    style={{
                      width: `${Math.min(100, Number(selectedLearner.progress_percent))}%`,
                    }}
                  />
                </div>
              </div>

              {/* Student Academic & Mentor Info */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="flex items-start gap-2">
                  <GraduationCap className="h-4 w-4 text-[#2F71E3] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Institution &amp; Academics</p>
                    <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                      {selectedLearner.college_name || "College not provided"}
                      {selectedLearner.roll_number ? ` • Roll: ${selectedLearner.roll_number}` : ""}
                    </p>
                    <p className="text-slate-500">
                      {[selectedLearner.academic_year, selectedLearner.current_semester]
                        .filter(Boolean)
                        .join(" • ") || "Academic year not recorded"}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 text-[#2F71E3] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Location, Activity &amp; Mentor</p>
                    <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                      {[selectedLearner.place, selectedLearner.state].filter(Boolean).join(", ") ||
                        "Location not provided"}
                    </p>
                    <p className="text-slate-500">
                      Skill Points: <strong>{selectedLearner.skill_points ?? 0}</strong> • Streak:{" "}
                      <strong>{selectedLearner.learning_streak ?? 0}d</strong> • Mentor:{" "}
                      <strong>{selectedLearner.assigned_mentor_name || "Unassigned"}</strong>
                    </p>
                  </div>
                </div>
              </div>

              {/* Module-by-Module Breakdown */}
              <div className="space-y-2.5">
                <p className="text-sm font-extrabold">Module-by-Module Completion</p>
                {!selectedLearner.module_breakdown || selectedLearner.module_breakdown.length === 0 ? (
                  <p className="text-xs text-slate-500">No curriculum modules added to this course yet.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {selectedLearner.module_breakdown.map((m) => (
                      <div
                        key={m.moduleId}
                        className={`rounded-xl border p-3 text-xs space-y-1 ${
                          m.completed
                            ? "border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20"
                            : "border-slate-200 dark:border-slate-800"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold truncate">
                            Week {m.weekNumber} &bull; M{m.moduleOrder}: {m.title}
                          </span>
                          {m.completed ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                          ) : (
                            <Badge variant="default">In Progress</Badge>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-500">
                          <span>
                            {m.totalLessons > 0
                              ? `Lessons: ${m.lessonsDone}/${m.totalLessons}`
                              : "Topic Quiz Module"}
                          </span>
                          {m.quizPassed !== null && (
                            <span
                              className={
                                m.quizPassed
                                  ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                                  : "text-amber-600 font-semibold"
                              }
                            >
                              Quiz:{" "}
                              {m.bestQuizScore !== null
                                ? `${m.bestQuizScore}% ${m.quizPassed ? "✔" : ""}`
                                : "Pending"}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>
      )}
    </PortalShell>
  );
}
