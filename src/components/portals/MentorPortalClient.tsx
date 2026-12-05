"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bell,
  CheckCircle2,
  ClipboardCheck,
  LayoutDashboard,
  Send,
  Users,
} from "lucide-react";
import { PortalShell, type PortalNavItem } from "@/components/layouts/PortalShell";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { formatDate } from "@/lib/utils";
import type { SessionUser } from "@/types";

interface MentorData {
  stats: {
    assignedStudents: number;
    avgProgress: number;
    completedAssignments: number;
    pendingAssignments: number;
  };
  assignedStudents: Array<{
    enrollment_id: string;
    student_id: string;
    course_id: string;
    student_name: string;
    student_email: string;
    student_phone: string | null;
    course_title: string;
    progress_percent: string;
    enrollment_status: string;
    lessons_completed: number;
    total_lessons: number;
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

  // Mentors ONLY see assigned students, their progress, and their assignment completions
  const navItems: PortalNavItem[] = [
    { id: "progress", label: "Student Progress", icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: "assignments", label: "Assignment Completions", icon: <ClipboardCheck className="h-4 w-4" />, badge: data?.stats.pendingAssignments },
    { id: "notifications", label: "Notifications", icon: <Bell className="h-4 w-4" /> },
  ];

  return (
    <PortalShell
      user={user}
      portalLabel="Mentor Observation Portal"
      navItems={navItems}
      activeTab={tab}
      onTabChange={setTab}
    >
      {loading && !data ? (
        <LoadingState label="Loading assigned students..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : data ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <Card className="p-4">
              <p className="text-xs text-slate-500">Assigned Students</p>
              <p className="text-2xl font-extrabold mt-1">{data.stats.assignedStudents}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-500">Average Progress</p>
              <p className="text-2xl font-extrabold mt-1">{data.stats.avgProgress}%</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-500">Assignments Completed</p>
              <p className="text-2xl font-extrabold mt-1 text-emerald-600">{data.stats.completedAssignments}</p>
            </Card>
            <Card className="p-4">
              <p className="text-xs text-slate-500">Pending / Incomplete</p>
              <p className="text-2xl font-extrabold mt-1 text-amber-600">{data.stats.pendingAssignments}</p>
            </Card>
          </div>

          {tab === "progress" && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-extrabold flex items-center gap-2">
                  <Users className="h-5 w-5 text-violet-600" />
                  Assigned Students & Learning Progress
                </h2>
                <p className="text-xs text-slate-500">
                  Observe your assigned students&apos; completion progress and send reminders to complete assignments.
                </p>
              </div>
              {data.assignedStudents.length === 0 ? (
                <EmptyState
                  title="No students assigned yet"
                  description="Once Admin assigns students to you, their progress and assignment statuses will appear here."
                />
              ) : (
                data.assignedStudents.map((st) => (
                  <Card key={st.enrollment_id} className="p-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-base">{st.student_name}</h3>
                        <p className="text-xs text-slate-500">
                          {st.student_email} {st.student_phone ? `• ${st.student_phone}` : ""} • Course: <strong>{st.course_title}</strong>
                        </p>
                      </div>
                      <Badge variant={Number(st.progress_percent) >= 100 ? "success" : "cyan"}>
                        {Math.round(Number(st.progress_percent))}% Progress ({st.lessons_completed}/{st.total_lessons} lessons)
                      </Badge>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-violet-600 to-cyan-500"
                        style={{ width: `${Math.min(100, Number(st.progress_percent))}%` }}
                      />
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      <Input
                        placeholder="Write assignment completion reminder to student..."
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
                                `Hi ${st.student_name}, please complete your pending assignments in ${st.course_title}.`,
                            },
                            "Reminder Sent"
                          )
                        }
                      >
                        <Send className="h-3.5 w-3.5" /> Remind Student
                      </Button>
                    </div>
                  </Card>
                ))
              )}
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
                        <p className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 text-xs">
                          {item.submission_text}
                        </p>
                      )}

                      {item.submission_id ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <Input
                            placeholder="Mentor feedback / remark..."
                            className="flex-1 min-w-[200px]"
                            value={feedbackMap[key] ?? item.feedback ?? ""}
                            onChange={(e) => setFeedbackMap({ ...feedbackMap, [key]: e.target.value })}
                          />
                          <Button
                            size="sm"
                            variant="cyan"
                            onClick={() =>
                              mentorAction(
                                {
                                  action: "review_submission",
                                  submissionId: item.submission_id,
                                  status: "approved",
                                  score: item.max_score,
                                  feedback: feedbackMap[key] || "Assignment completed satisfactorily.",
                                },
                                "Marked Approved"
                              )
                            }
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Mark Complete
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
                                  feedback: feedbackMap[key] || "Please revise and resubmit.",
                                },
                                "Resubmission Requested"
                              )
                            }
                          >
                            Request Revision
                          </Button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2 rounded-xl bg-amber-50 dark:bg-amber-950/30 p-3 text-xs">
                          <span className="text-amber-800 dark:text-amber-200 font-medium">
                            Not submitted yet — remind the student to complete this assignment.
                          </span>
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
                                },
                                "Reminder Sent"
                              )
                            }
                          >
                            <Send className="h-3.5 w-3.5" /> Tell Student to Complete
                          </Button>
                        </div>
                      )}
                    </Card>
                  );
                })
              )}
            </div>
          )}

          {tab === "notifications" && (
            <Card className="p-6 space-y-3">
              <h3 className="font-bold text-lg">Mentor Notifications</h3>
              {data.notifications.length === 0 ? (
                <p className="text-xs text-slate-500">No notifications yet.</p>
              ) : (
                data.notifications.map((n) => (
                  <div key={n.id} className="rounded-xl border p-3 text-xs">
                    <p className="font-bold">{n.title}</p>
                    <p className="text-slate-500 mt-0.5">{n.message}</p>
                  </div>
                ))
              )}
            </Card>
          )}
        </div>
      ) : null}
    </PortalShell>
  );
}
