"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bell,
  BookOpen,
  Briefcase,
  Calendar,
  FileText,
  LayoutDashboard,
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
    internSubmissions?: number;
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
  notifications: Array<{ id: string; title: string; message: string; is_read: boolean }>;
}

export function FacultyPortalClient({ user }: { user: SessionUser }) {
  const { toast } = useToast();
  const [tab, setTab] = useState("overview");
  const [data, setData] = useState<FacultyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
                <h2 className="text-2xl font-extrabold">Faculty Courses &amp; Internships Studio — {user.full_name}</h2>
                <p className="text-xs text-slate-500">
                  Manage skill courses, curriculum modules, internships, and live technical workshops. (Student progress tracking is handled in the Mentor Portal.)
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                  { label: "Skill Courses", val: data.stats.assignedCourses },
                  { label: "Internships Taught", val: data.stats.assignedInternships },
                  { label: "Workshops", val: data.stats.upcomingWorkshops },
                  { label: "Course Modules", val: data.stats.activeModules },
                ].map((k) => (
                  <Card key={k.label} className="p-4">
                    <p className="text-xs text-slate-500">{k.label}</p>
                    <p className="text-2xl font-extrabold mt-1">{k.val}</p>
                  </Card>
                ))}
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-extrabold">Assigned Skill Courses</h3>
                  <Button size="sm" variant="outline" onClick={() => setTab("courses")}>
                    Manage Course Content →
                  </Button>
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
                          <p className="text-xs text-slate-500">{c.duration} • {c.status.toUpperCase()}</p>
                        </div>
                        <BookOpen className="h-6 w-6 text-violet-600" />
                      </Card>
                    ))
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-extrabold">Assigned Internships</h3>
                  <Button size="sm" variant="outline" onClick={() => setTab("internships")}>
                    Manage Internships →
                  </Button>
                </div>
                {data.internships.length === 0 ? (
                  <EmptyState
                    title="No assigned internships yet"
                    description="Internships assigned by Admin for you to lead will appear here."
                  />
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {data.internships.map((ip) => (
                      <Card key={ip.id} className="p-5 flex items-center justify-between">
                        <div>
                          <Badge variant="purple">{ip.internship_type.replace("_", " ").toUpperCase()}</Badge>
                          <h4 className="font-bold mt-1">{ip.title}</h4>
                          <p className="text-xs text-slate-500">{ip.duration} • {ip.status.toUpperCase()}</p>
                        </div>
                        <Briefcase className="h-6 w-6 text-cyan-600" />
                      </Card>
                    ))}
                  </div>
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

          {tab === "notifications" && (
            <Card className="p-6 space-y-3">
              <h3 className="font-bold text-lg">Faculty Notifications</h3>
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
