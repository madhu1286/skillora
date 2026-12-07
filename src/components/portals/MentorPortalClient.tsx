"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Award,
  Bell,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  LayoutDashboard,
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
    lessons_completed: number;
    total_lessons: number;
    modules_completed?: number;
    total_modules?: number;
    quizzes_passed?: number;
    total_quizzes?: number;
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
  const [expandedEnrollments, setExpandedEnrollments] = useState<Record<string, boolean>>({});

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
    { id: "progress", label: "Course & Student Progress", icon: <LayoutDashboard className="h-4 w-4" /> },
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
      portalLabel="Mentor Observation Portal"
      navItems={navItems}
      activeTab={tab}
      onTabChange={setTab}
    >
      {loading && !data ? (
        <LoadingState label="Loading assigned courses & students..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : data ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            <Card className="p-4">
              <p className="text-xs text-slate-500">My Courses</p>
              <p className="text-2xl font-extrabold mt-1">{coursesList.length}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-500">Tracked Students</p>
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
                      Course Students &amp; Module Completion Tracker
                    </h2>
                    <p className="text-xs text-slate-500">
                      Track how many modules, lessons, weekly quizzes, and final assessments each student has completed.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <div className="relative">
                      <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-3" />
                      <Input
                        placeholder="Search student..."
                        value={studentSearch}
                        onChange={(e) => setStudentSearch(e.target.value)}
                        className="pl-8 h-9 w-48 text-xs"
                      />
                    </div>
                    <Select
                      value={courseFilter}
                      onChange={(e) => setCourseFilter(e.target.value)}
                      className="h-9 w-52 text-xs"
                    >
                      <option value="all">All Assigned Courses</option>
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
                    title="No matching students found"
                    description="Once Admin links you as Course Mentor or assigns students to you, their module-by-module completion will appear here."
                  />
                ) : (
                  filteredStudents.map((st) => {
                    const modulesDone = st.modules_completed ?? 0;
                    const modulesTotal = st.total_modules ?? 0;
                    const quizzesPassed = st.quizzes_passed ?? 0;
                    const quizzesTotal = st.total_quizzes ?? 0;
                    const breakdown = st.module_breakdown || [];
                    const isExpanded = Boolean(expandedEnrollments[st.enrollment_id]);
                    const modulePct =
                      modulesTotal > 0
                        ? Math.round((modulesDone / modulesTotal) * 100)
                        : Math.round(Number(st.progress_percent || 0));

                    return (
                      <Card key={st.enrollment_id} className="p-5 space-y-3">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                          <div>
                            <h3 className="font-bold text-base">{st.student_name}</h3>
                            <p className="text-xs text-slate-500">
                              {st.student_email} {st.student_phone ? `• ${st.student_phone}` : ""} • Course:{" "}
                              <strong>{st.course_title}</strong>
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant={modulesTotal > 0 && modulesDone >= modulesTotal ? "success" : "cyan"}>
                              Modules: {modulesDone}/{modulesTotal} Completed
                            </Badge>
                            <Badge variant="default">
                              Lessons: {st.lessons_completed}/{st.total_lessons}
                            </Badge>
                            {quizzesTotal > 0 && (
                              <Badge variant={quizzesPassed >= quizzesTotal ? "success" : "warning"}>
                                Quizzes: {quizzesPassed}/{quizzesTotal} Passed
                              </Badge>
                            )}
                            {st.final_exam_passed ? (
                              <Badge variant="success">
                                <Award className="h-3 w-3 mr-1" />
                                Final: {st.final_exam_score ?? 100}%
                              </Badge>
                            ) : st.final_exam_score !== null && st.final_exam_score !== undefined ? (
                              <Badge variant="warning">Final Attempted: {st.final_exam_score}%</Badge>
                            ) : null}
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] text-slate-500">
                            <span>Overall Module Progress</span>
                            <span className="font-bold text-slate-700 dark:text-slate-200">{modulePct}%</span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-[#2F71E3] to-cyan-500 transition-all"
                              style={{ width: `${Math.min(100, modulePct)}%` }}
                            />
                          </div>
                        </div>

                        {breakdown.length > 0 && (
                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedEnrollments((prev) => ({
                                  ...prev,
                                  [st.enrollment_id]: !prev[st.enrollment_id],
                                }))
                              }
                              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#2F71E3] hover:underline cursor-pointer"
                            >
                              {isExpanded ? (
                                <ChevronDown className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronRight className="h-3.5 w-3.5" />
                              )}
                              {isExpanded
                                ? "Hide Module Breakdown"
                                : `View Module-by-Module Breakdown (${modulesDone}/${modulesTotal})`}
                            </button>

                            {isExpanded && (
                              <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                {breakdown.map((m) => (
                                  <div
                                    key={m.moduleId}
                                    className={`rounded-xl border px-3 py-2 text-xs space-y-1 ${
                                      m.completed
                                        ? "border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20"
                                        : "border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40"
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-bold truncate">
                                        W{m.weekNumber} &bull; M{m.moduleOrder}: {m.title}
                                      </span>
                                      {m.completed ? (
                                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                                      ) : null}
                                    </div>
                                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                                      <span>
                                        {m.totalLessons > 0
                                          ? `Lessons: ${m.lessonsDone}/${m.totalLessons}`
                                          : "Quiz Module"}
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
                        )}

                        <div className="flex flex-col sm:flex-row gap-2 pt-1">
                          <Input
                            placeholder="Write progress / assignment reminder to student..."
                            value={reminderMsg[st.enrollment_id] || ""}
                            onChange={(e) =>
                              setReminderMsg({ ...reminderMsg, [st.enrollment_id]: e.target.value })
                            }
                          />
                          <Button
                            size="sm"
                            onClick={() =>
                              mentorAction(
                                {
                                  action: "send_reminder",
                                  studentId: st.student_id,
                                  courseId: st.course_id,
                                  message:
                                    reminderMsg[st.enrollment_id] ||
                                    `Hi ${st.student_name}, you have completed ${modulesDone}/${modulesTotal} modules in ${st.course_title}. Keep going!`,
                                },
                                "Reminder Sent"
                              )
                            }
                          >
                            <Send className="h-3.5 w-3.5" /> Remind Student
                          </Button>
                        </div>
                      </Card>
                    );
                  })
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
    </PortalShell>
  );
}
