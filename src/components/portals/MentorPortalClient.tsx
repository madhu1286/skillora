"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Award,
  Bell,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  MapPin,
  Search,
  Send,
  Users,
} from "lucide-react";
import { PortalShell, type PortalNavItem } from "@/components/layouts/PortalShell";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { formatDate } from "@/lib/utils";
import type { SessionUser } from "@/types";

interface ModuleProgressItem {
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

interface MentorData {
  stats: {
    assignedStudents: number;
    avgProgress: number;
    completedAssignments: number;
    pendingAssignments: number;
    totalModulesCompletedAcrossStudents?: number;
  };
  mentorCourses?: Array<{
    courseId: string;
    courseCode: string;
    courseTitle: string;
    totalModules: number;
    enrolledCount: number;
    completedAllModulesCount: number;
    avgProgress: number;
  }>;
  assignedStudents: Array<{
    enrollment_id: string;
    student_id: string;
    course_id: string;
    student_name: string;
    student_email: string;
    student_phone: string | null;
    course_code?: string;
    course_title: string;
    progress_percent: string;
    enrollment_status: string;
    enrolled_at?: string | null;
    college_name?: string | null;
    roll_number?: string | null;
    place?: string | null;
    state?: string | null;
    academic_year?: string | null;
    current_semester?: string | null;
    skill_points?: number | null;
    learning_streak?: number | null;
    certificate_code?: string | null;
    lessons_completed: number;
    total_lessons: number;
    modules_completed?: number;
    total_modules?: number;
    quizzes_passed?: number;
    total_quizzes?: number;
    assignments_submitted?: number;
    assignments_approved?: number;
    total_assignments?: number;
    final_exam_passed?: boolean;
    final_exam_score?: number | null;
    module_breakdown?: ModuleProgressItem[];
  }>;
  assignmentStatusList: Array<{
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
  }>;
  notifications: Array<{ id: string; title: string; message: string; is_read: boolean }>;
}

export function MentorPortalClient({ user }: { user: SessionUser }) {
  const { toast } = useToast();
  const [tab, setTab] = useState("progress");
  const [data, setData] = useState<MentorData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reminderMsg, setReminderMsg] = useState<Record<string, string>>({});
  const [feedbackMap, setFeedbackMap] = useState<Record<string, string>>({});
  const [courseFilter, setCourseFilter] = useState<string>("all");
  const [studentSearch, setStudentSearch] = useState<string>("");
  const [selectedLearner, setSelectedLearner] = useState<MentorData["assignedStudents"][number] | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/mentor/overview", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load mentor view");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const mentorAction = async (payload: unknown, title: string) => {
    const res = await fetch("/api/mentor/actions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      toast({ type: "error", title: "Failed", description: json.error });
      return;
    }
    toast({ type: "success", title, description: json.message });
    await loadData();
  };

  const navItems: PortalNavItem[] = [
    { id: "progress", label: "Enrolled Learners", icon: <Users className="h-4 w-4" /> },
    { id: "assignments", label: "Assignment Completions", icon: <ClipboardCheck className="h-4 w-4" />, badge: data?.stats.pendingAssignments },
    { id: "notifications", label: "Notifications", icon: <Bell className="h-4 w-4" /> },
  ];

  const coursesList = data?.mentorCourses || [];
  const filteredStudents = (data?.assignedStudents || []).filter((st) => {
    if (courseFilter !== "all" && st.course_id !== courseFilter) return false;
    const q = studentSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      st.student_name.toLowerCase().includes(q) ||
      st.student_email.toLowerCase().includes(q) ||
      st.course_title.toLowerCase().includes(q)
    );
  });

  return (
    <PortalShell
      user={user}
      portalLabel="Mentor Tracking Portal"
      navItems={navItems}
      activeTab={tab}
      onTabChange={setTab}
    >
      {loading && !data ? (
        <LoadingState label="Loading enrolled learners & tracking data..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : data ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            <Card className="p-4">
              <p className="text-xs text-slate-500">Tracked Courses</p>
              <p className="text-2xl font-extrabold mt-1">{coursesList.length}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-500">Enrolled Learners</p>
              <p className="text-2xl font-extrabold mt-1">{data.stats.assignedStudents}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-500">Modules Completed</p>
              <p className="text-2xl font-extrabold mt-1 text-blue-600">
                {data.stats.totalModulesCompletedAcrossStudents ?? 0}
              </p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-500">Average Progress</p>
              <p className="text-2xl font-extrabold mt-1">{data.stats.avgProgress}%</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-500">Pending Assignments</p>
              <p className="text-2xl font-extrabold mt-1 text-amber-600">{data.stats.pendingAssignments}</p>
            </Card>
          </div>

          {tab === "progress" && (
            <div className="space-y-6">
              {coursesList.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-lg font-extrabold flex items-center gap-2">
                      <BookOpen className="h-5 w-5 text-[#2F71E3]" />
                      Assigned Courses Overview
                    </h2>
                    {courseFilter !== "all" && (
                      <Button size="sm" variant="outline" onClick={() => setCourseFilter("all")}>
                        Show All Courses
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {coursesList.map((c) => {
                      const active = courseFilter === c.courseId;
                      return (
                        <button
                          key={c.courseId}
                          type="button"
                          onClick={() =>
                            setCourseFilter((prev) => (prev === c.courseId ? "all" : c.courseId))
                          }
                          className={`text-left rounded-2xl border p-4 space-y-2 transition-all cursor-pointer ${
                            active
                              ? "border-2 border-[#2F71E3] bg-blue-50/40 dark:bg-blue-950/20 shadow-sm"
                              : "border-[var(--border)] bg-[var(--card)] hover:border-[#2F71E3]/50"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <Badge variant="cyan">{c.courseCode}</Badge>
                            <span className="text-xs font-bold text-[#2F71E3]">
                              {c.avgProgress}% avg
                            </span>
                          </div>
                          <p className="font-bold text-sm truncate">{c.courseTitle}</p>
                          <div className="flex flex-wrap gap-3 text-[11px] text-slate-500">
                            <span>{c.totalModules} Modules</span>
                            <span>{c.enrolledCount} Students</span>
                            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                              {c.completedAllModulesCount} Finished All
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-extrabold flex items-center gap-2">
                      <Users className="h-5 w-5 text-[#2F71E3]" />
                      Free Course Enrolled Learners ({filteredStudents.length})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Track students enrolled in free courses — click any learner row to inspect completed modules, lessons, quiz scores, assignments, and academic profile.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <div className="relative">
                      <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-3" />
                      <Input
                        placeholder="Search learner or email..."
                        value={studentSearch}
                        onChange={(e) => setStudentSearch(e.target.value)}
                        className="pl-8 h-9 w-52 text-xs"
                      />
                    </div>
                    <Select
                      value={courseFilter}
                      onChange={(e) => setCourseFilter(e.target.value)}
                      className="h-9 w-52 text-xs"
                    >
                      <option value="all">All My Courses</option>
                      {coursesList.map((c) => (
                        <option key={c.courseId} value={c.courseId}>
                          {c.courseTitle} ({c.enrolledCount})
                        </option>
                      ))}
                    </Select>
                  </div>
                </div>

                {filteredStudents.length === 0 ? (
                  <EmptyState
                    title="No matching enrolled learners found"
                    description="Students who select you as their mentor (or are mapped to your courses) will appear here with full module tracking."
                  />
                ) : (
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
                        {filteredStudents.map((st) => {
                          const modulesDone = st.modules_completed ?? 0;
                          const modulesTotal = st.total_modules ?? 0;
                          const quizzesPassed = st.quizzes_passed ?? 0;
                          const quizzesTotal = st.total_quizzes ?? 0;
                          const modulePct =
                            modulesTotal > 0
                              ? Math.round((modulesDone / modulesTotal) * 100)
                              : Math.round(Number(st.progress_percent || 0));

                          return (
                            <tr
                              key={st.enrollment_id}
                              onClick={() => setSelectedLearner(st)}
                              className="cursor-pointer hover:bg-blue-50/50 dark:hover:bg-slate-800/60 transition-colors"
                            >
                              <td className="p-4 font-semibold">{st.student_name}</td>
                              <td className="p-4 text-slate-500">{st.student_email}</td>
                              <td className="p-4">{st.course_title}</td>
                              <td className="p-4">
                                <Badge
                                  variant={
                                    modulesTotal > 0 && modulesDone >= modulesTotal
                                      ? "success"
                                      : "cyan"
                                  }
                                >
                                  {modulesDone} / {modulesTotal} Modules
                                </Badge>
                              </td>
                              <td className="p-4 text-xs font-medium">
                                {quizzesPassed} / {quizzesTotal} passed
                              </td>
                              <td className="p-4 font-bold">{modulePct}%</td>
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
                          );
                        })}
                      </tbody>
                    </table>
                  </Card>
                )}
              </div>
            </div>
          )}

          {tab === "assignments" && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-extrabold">Student Assignment Completions</h2>
                <p className="text-xs text-slate-500">
                  Track which assignments are pending, submitted, or approved, and follow up with students.
                </p>
              </div>
              {data.assignmentStatusList.length === 0 ? (
                <EmptyState
                  title="No assignments found for your assigned students"
                  description="Assignments posted by Faculty for your students' courses will appear here."
                />
              ) : (
                data.assignmentStatusList.map((item) => {
                  const key = `${item.assignment_id}-${item.student_id}`;
                  return (
                    <Card key={key} className="p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="font-bold text-base">{item.assignment_title}</h3>
                          <p className="text-xs text-slate-500">
                            Student: <strong>{item.student_name}</strong> ({item.student_email}) • {item.course_title} • Due: {formatDate(item.due_date)}
                          </p>
                        </div>
                        <Badge
                          variant={
                            item.submission_status === "approved"
                              ? "success"
                              : item.submission_status === "submitted"
                              ? "cyan"
                              : "warning"
                          }
                        >
                          {item.submission_status.replace("_", " ").toUpperCase()}
                        </Badge>
                      </div>

                      {item.submission_text && (
                        <p className="text-xs rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3">
                          {item.submission_text}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-2">
                        {item.submission_id ? (
                          <>
                            <Input
                              placeholder="Feedback for student..."
                              value={feedbackMap[item.submission_id] ?? item.feedback ?? ""}
                              onChange={(e) =>
                                setFeedbackMap({ ...feedbackMap, [item.submission_id!]: e.target.value })
                              }
                              className="max-w-sm"
                            />
                            <Button
                              size="sm"
                              onClick={() =>
                                mentorAction(
                                  {
                                    action: "review_submission",
                                    submissionId: item.submission_id,
                                    status: "approved",
                                    score: item.max_score,
                                    feedback:
                                      feedbackMap[item.submission_id!] || "Completed and reviewed by Mentor.",
                                  },
                                  "Assignment Marked Complete"
                                )
                              }
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                mentorAction(
                                  {
                                    action: "review_submission",
                                    submissionId: item.submission_id,
                                    status: "resubmission_required",
                                    feedback:
                                      feedbackMap[item.submission_id!] || "Please revise and resubmit.",
                                  },
                                  "Resubmission Requested"
                                )
                              }
                            >
                              Request Revision
                            </Button>
                          </>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              mentorAction(
                                {
                                  action: "send_reminder",
                                  studentId: item.student_id,
                                  courseId: item.course_id,
                                  assignmentTitle: item.assignment_title,
                                  message: `Reminder: "${item.assignment_title}" in ${item.course_title} is due ${formatDate(item.due_date)}.`,
                                },
                                "Reminder Sent"
                              )
                            }
                          >
                            <Send className="h-3.5 w-3.5" /> Remind to Complete
                          </Button>
                        )}
                      </div>
                    </Card>
                  );
                })
              )}
            </div>
          )}

          {tab === "notifications" && (
            <div className="space-y-3">
              {data.notifications.length === 0 ? (
                <EmptyState
                  title="No notifications yet"
                  description="Course updates and assignment alerts will appear here."
                />
              ) : (
                data.notifications.map((n) => (
                  <Card key={n.id} className="p-4">
                    <p className="font-bold text-sm">{n.title}</p>
                    <p className="text-xs text-slate-500 mt-1">{n.message}</p>
                  </Card>
                ))
              )}
            </div>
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
                      selectedLearner.enrollment_status === "completed" ? "success" : "default"
                    }
                  >
                    {(selectedLearner.enrollment_status || "active").toUpperCase()}
                  </Badge>
                  {selectedLearner.certificate_code && (
                    <Badge variant="success">
                      <Award className="h-3 w-3 mr-1" />
                      Cert: {selectedLearner.certificate_code}
                    </Badge>
                  )}
                </div>
                <h3 className="text-xl font-extrabold">{selectedLearner.student_name}</h3>
                <p className="text-xs text-slate-500">
                  {selectedLearner.student_email}
                  {selectedLearner.student_phone ? ` • ${selectedLearner.student_phone}` : ""} • Course:{" "}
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
                    {selectedLearner.lessons_completed} / {selectedLearner.total_lessons}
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
                  <span className="font-semibold">Overall Module Progress</span>
                  <span className="font-extrabold">
                    {(selectedLearner.total_modules ?? 0) > 0
                      ? Math.round(
                          ((selectedLearner.modules_completed ?? 0) /
                            (selectedLearner.total_modules ?? 1)) *
                            100
                        )
                      : Math.round(Number(selectedLearner.progress_percent || 0))}
                    %
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#2F71E3] to-cyan-500"
                    style={{
                      width: `${Math.min(
                        100,
                        (selectedLearner.total_modules ?? 0) > 0
                          ? Math.round(
                              ((selectedLearner.modules_completed ?? 0) /
                                (selectedLearner.total_modules ?? 1)) *
                                100
                            )
                          : Number(selectedLearner.progress_percent || 0)
                      )}%`,
                    }}
                  />
                </div>
              </div>

              {/* Student Academic & Location Info */}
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
                    <p className="font-bold">Location &amp; Activity</p>
                    <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                      {[selectedLearner.place, selectedLearner.state].filter(Boolean).join(", ") ||
                        "Location not provided"}
                    </p>
                    <p className="text-slate-500">
                      Skill Points: <strong>{selectedLearner.skill_points ?? 0}</strong> • Streak:{" "}
                      <strong>{selectedLearner.learning_streak ?? 0}d</strong>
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

              {/* Direct Reminder Action */}
              <div className="pt-2 border-t border-[var(--border)] space-y-2">
                <p className="text-xs font-bold">Send Progress / Assignment Reminder</p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    placeholder="Write reminder message for learner..."
                    value={reminderMsg[selectedLearner.enrollment_id] || ""}
                    onChange={(e) =>
                      setReminderMsg({
                        ...reminderMsg,
                        [selectedLearner.enrollment_id]: e.target.value,
                      })
                    }
                  />
                  <Button
                    size="sm"
                    onClick={() =>
                      mentorAction(
                        {
                          action: "send_reminder",
                          studentId: selectedLearner.student_id,
                          courseId: selectedLearner.course_id,
                          message:
                            reminderMsg[selectedLearner.enrollment_id] ||
                            `Hi ${selectedLearner.student_name}, you have completed ${selectedLearner.modules_completed ?? 0}/${selectedLearner.total_modules ?? 0} modules in ${selectedLearner.course_title}. Keep going!`,
                        },
                        "Reminder Sent"
                      )
                    }
                  >
                    <Send className="h-3.5 w-3.5" /> Remind Student
                  </Button>
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}
    </PortalShell>
  );
}
