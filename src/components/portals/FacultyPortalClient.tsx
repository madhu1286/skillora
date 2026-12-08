"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Award,
  Bell,
  BookOpen,
  Briefcase,
  Calendar,
  Clock,
  Download,
  ExternalLink,
  FileText,
  LayoutDashboard,
  Loader2,
  Trash2,
  Upload,
  UserPlus,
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
import { uploadMediaAsset } from "@/lib/uploads/client-media";
import { formatDate } from "@/lib/utils";
import type { SessionUser } from "@/types";

interface FacultyData {
  stats: {
    assignedCourses: number;
    assignedInternships: number;
    upcomingWorkshops: number;
    activeModules: number;
    internSubmissions?: number;
    scheduledClasses?: number;
    recordedVideos?: number;
    sharedNotes?: number;
  };
  courses: Array<{
    id: string;
    course_code: string;
    title: string;
    duration: string;
    fee_amount: string;
    status: string;
    enrolled_count: number;
    instructor_id?: string | null;
    primary_lecturer_name?: string | null;
  }>;
  modules: Array<{ id: string; course_id: string; module_order: number; title: string; course_title: string }>;
  lessons?: Array<{
    id: string;
    module_id: string;
    title: string;
    lesson_type: string;
    video_url: string | null;
    course_title: string;
    module_title: string;
  }>;
  materials?: Array<{
    id: string;
    course_id: string;
    module_id: string;
    title: string;
    material_type: string;
    file_url: string;
    course_title: string;
    module_title: string;
  }>;
  assignments: Array<{ id: string; title: string; course_title: string; submission_count: number; due_date: string | null }>;
  subLecturers?: Array<{
    id: string;
    course_id: string;
    lecturer_id: string;
    full_name: string;
    email: string;
  }>;
  availableFaculty?: Array<{ id: string; full_name: string; email: string; role: string }>;
  liveClasses?: Array<{
    id: string;
    course_id: string;
    module_id: string | null;
    lecturer_id: string | null;
    lecturer_name: string | null;
    title: string;
    description: string | null;
    scheduled_at: string;
    duration_minutes: number;
    meeting_link: string | null;
    recorded_video_url: string | null;
    notes_url: string | null;
    notes_title: string | null;
    status: string;
    course_title: string;
    course_code: string;
  }>;
  finalTests?: Array<{
    id: string;
    course_id: string;
    title: string;
    description: string | null;
    pass_percentage: string;
    duration_minutes: number;
    scheduled_at: string | null;
    course_title: string;
    questions_count: number;
    attempts_count: number;
  }>;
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
  const [lessonForm, setLessonForm] = useState({ courseId: "", moduleId: "", title: "", lessonType: "video", videoUrl: "", textContent: "" });
  const [matForm, setMatForm] = useState({ courseId: "", moduleId: "", title: "", fileUrl: "", materialType: "notes" });
  const [uploadingNote, setUploadingNote] = useState(false);

  const [classForm, setClassForm] = useState({
    courseId: "",
    lecturerId: user.id,
    title: "",
    description: "",
    scheduledAt: "",
    durationMinutes: "60",
    meetingLink: "",
    notesUrl: "",
    notesTitle: "",
  });
  const [classVideoDraft, setClassVideoDraft] = useState<Record<string, string>>({});
  const [classNotesDraft, setClassNotesDraft] = useState<Record<string, { url: string; title: string }>>({});
  const [uploadingClassNoteId, setUploadingClassNoteId] = useState<string | null>(null);
  const [subLecturerPick, setSubLecturerPick] = useState<Record<string, string>>({});

  const [testForm, setTestForm] = useState({
    courseId: "",
    title: "",
    scheduledDate: "",
    passPercentage: "40",
    durationMinutes: "45",
    description: "",
  });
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
        setLessonForm((p) => ({ ...p, courseId: p.courseId || cid }));
        setMatForm((p) => ({ ...p, courseId: p.courseId || cid }));
        setAssignForm((p) => ({ ...p, courseId: p.courseId || cid }));
        setClassForm((p) => ({ ...p, courseId: p.courseId || cid }));
        setTestForm((p) => ({ ...p, courseId: p.courseId || cid }));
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

  const uploadDocumentFile = async (
    file: File,
    onDone: (url: string, filename: string) => void,
    setBusy: (b: boolean) => void
  ) => {
    setBusy(true);
    try {
      const url = await uploadMediaAsset(file);
      onDone(url, file.name);
      toast({
        type: "success",
        title: "Notes File Uploaded",
        description: `${file.name} uploaded and ready to share.`,
      });
    } catch (err) {
      toast({
        type: "error",
        title: "Upload Failed",
        description: err instanceof Error ? err.message : "Could not upload notes file",
      });
    } finally {
      setBusy(false);
    }
  };

  const navItems: PortalNavItem[] = [
    { id: "overview", label: "Teaching Overview", icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: "schedule", label: "Schedule of Classes", icon: <Clock className="h-4 w-4" />, badge: data?.stats.scheduledClasses },
    { id: "courses", label: "Videos, Notes & Lecturers", icon: <Video className="h-4 w-4" /> },
    { id: "assignments", label: "Final Test & Assignments", icon: <Award className="h-4 w-4" /> },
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
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-2xl font-extrabold">Faculty Courses &amp; Internships Studio — {user.full_name}</h2>
                  <p className="text-xs text-slate-500">
                    Manage paid skill courses, live class schedules, recorded videos, shared notes, final tests (40% min pass), and internships. Free courses are excluded here.
                  </p>
                </div>
                <Badge variant="purple">Paid Courses Only</Badge>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                {[
                  { label: "Paid Skill Courses", val: data.stats.assignedCourses },
                  { label: "Scheduled Classes", val: data.stats.scheduledClasses ?? 0 },
                  { label: "Recorded Videos", val: data.stats.recordedVideos ?? 0 },
                  { label: "Shared Notes", val: data.stats.sharedNotes ?? 0 },
                  { label: "Internships Taught", val: data.stats.assignedInternships },
                ].map((k) => (
                  <Card key={k.label} className="p-4">
                    <p className="text-xs text-slate-500">{k.label}</p>
                    <p className="text-2xl font-extrabold mt-1">{k.val}</p>
                  </Card>
                ))}
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-extrabold">Assigned Paid Skill Courses</h3>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => setTab("schedule")}>
                      Schedule Live Class →
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setTab("courses")}>
                      Videos, Notes &amp; Sub-Lecturers →
                    </Button>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {data.courses.length === 0 ? (
                    <EmptyState
                      title="No paid skill courses assigned yet"
                      description="Paid courses (fee > INR 0) assigned to you as Primary Lecturer or Sub-Lecturer appear here. Free courses are never shown in Faculty Portal."
                    />
                  ) : (
                    data.courses.map((c) => {
                      const subs = (data.subLecturers || []).filter((s) => s.course_id === c.id);
                      return (
                        <Card key={c.id} className="p-5 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <Badge variant="cyan">{c.course_code}</Badge>
                              <h3 className="font-bold mt-1">{c.title}</h3>
                              <p className="text-xs text-slate-500">
                                {c.duration} • INR {c.fee_amount} • Lecturer:{" "}
                                <strong>{c.primary_lecturer_name || user.full_name}</strong>
                              </p>
                            </div>
                            <BookOpen className="h-6 w-6 text-violet-600 shrink-0" />
                          </div>
                          {subs.length > 0 && (
                            <p className="text-[11px] text-slate-500">
                              Sub-Lecturers: <strong>{subs.map((s) => s.full_name).join(", ")}</strong>
                            </p>
                          )}
                        </Card>
                      );
                    })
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

          {tab === "schedule" && (
            <div className="space-y-6">
              <Card className="p-6 space-y-4">
                <div>
                  <h3 className="font-bold text-lg">Schedule a Paid Course Live Class</h3>
                  <p className="text-xs text-slate-500">
                    Schedule live sessions for paid courses, assign the session lecturer or sub-lecturer, and share the meeting link or class notes.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Select
                    value={classForm.courseId}
                    onChange={(e) => setClassForm({ ...classForm, courseId: e.target.value })}
                  >
                    <option value="">Select Paid Course</option>
                    {data.courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title} (INR {c.fee_amount})
                      </option>
                    ))}
                  </Select>
                  <Select
                    value={classForm.lecturerId}
                    onChange={(e) => setClassForm({ ...classForm, lecturerId: e.target.value })}
                  >
                    <option value={user.id}>Lecturer: {user.full_name} (You)</option>
                    {(data.availableFaculty || [])
                      .filter((f) => f.id !== user.id)
                      .map((f) => (
                        <option key={f.id} value={f.id}>
                          Sub / Guest Lecturer: {f.full_name}
                        </option>
                      ))}
                  </Select>
                  <Input
                    placeholder="Live Class Title (e.g. Week 2 Live Sprint)"
                    value={classForm.title}
                    onChange={(e) => setClassForm({ ...classForm, title: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Input
                    type="datetime-local"
                    value={classForm.scheduledAt}
                    onChange={(e) => setClassForm({ ...classForm, scheduledAt: e.target.value })}
                  />
                  <Input
                    type="number"
                    min={15}
                    max={360}
                    placeholder="Duration (minutes)"
                    value={classForm.durationMinutes}
                    onChange={(e) => setClassForm({ ...classForm, durationMinutes: e.target.value })}
                  />
                  <Input
                    placeholder="Live Meeting Link (Zoom / Google Meet)"
                    value={classForm.meetingLink}
                    onChange={(e) => setClassForm({ ...classForm, meetingLink: e.target.value })}
                  />
                </div>
                <Textarea
                  placeholder="Session agenda & topics covered..."
                  value={classForm.description}
                  onChange={(e) => setClassForm({ ...classForm, description: e.target.value })}
                />
                <Button
                  size="sm"
                  onClick={async () => {
                    const ok = await facultyAction(
                      { action: "schedule_live_class", ...classForm },
                      "Live Class Scheduled"
                    );
                    if (ok) {
                      setClassForm((p) => ({
                        ...p,
                        title: "",
                        description: "",
                        scheduledAt: "",
                        meetingLink: "",
                      }));
                    }
                  }}
                >
                  <Calendar className="h-4 w-4" /> Schedule Live Class
                </Button>
              </Card>

              <div className="space-y-4">
                <h3 className="font-bold text-lg">
                  Scheduled Live Classes &amp; Recorded Video / Notes Upload ({(data.liveClasses || []).length})
                </h3>
                {(data.liveClasses || []).length === 0 ? (
                  <EmptyState
                    title="No live classes scheduled yet"
                    description="Schedule a live class above for your paid skill course to share meeting links, upload recorded videos, and attach notes."
                  />
                ) : (
                  (data.liveClasses || []).map((lc) => {
                    const vidDraft = classVideoDraft[lc.id] ?? lc.recorded_video_url ?? "";
                    const noteDraft = classNotesDraft[lc.id] ?? {
                      url: lc.notes_url ?? "",
                      title: lc.notes_title ?? `${lc.title} Notes`,
                    };
                    return (
                      <Card key={lc.id} className="p-5 space-y-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge variant="cyan">{lc.course_code}</Badge>
                              <Badge
                                variant={
                                  lc.status === "completed"
                                    ? "success"
                                    : lc.status === "live"
                                    ? "purple"
                                    : "warning"
                                }
                              >
                                {lc.status.toUpperCase()}
                              </Badge>
                            </div>
                            <h4 className="font-bold text-base">{lc.title}</h4>
                            <p className="text-xs text-slate-500">
                              {lc.course_title} • Lecturer: <strong>{lc.lecturer_name || user.full_name}</strong> •{" "}
                              {new Date(lc.scheduled_at).toLocaleString()} ({lc.duration_minutes} mins)
                            </p>
                            {lc.description && (
                              <p className="text-xs text-slate-600 dark:text-slate-400">{lc.description}</p>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {lc.meeting_link && (
                              <a
                                href={lc.meeting_link}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold text-[#2F71E3] hover:bg-blue-50 dark:hover:bg-slate-800"
                              >
                                Join Live <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                facultyAction(
                                  { action: "delete_live_class", classId: lc.id },
                                  "Class Deleted"
                                )
                              }
                            >
                              <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                            </Button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-4">
                          <div className="space-y-2">
                            <VideoUploader
                              label="Upload Live Recorded Video (MP4 / WebM or Link)"
                              value={vidDraft}
                              onChange={(url) =>
                                setClassVideoDraft((prev) => ({ ...prev, [lc.id]: url }))
                              }
                              placeholder="Recorded video URL"
                            />
                            {lc.recorded_video_url && (
                              <p className="text-[11px] text-emerald-600 font-semibold">
                                Recording attached ✓
                              </p>
                            )}
                          </div>

                          <div className="space-y-2">
                            <label className="text-xs font-semibold block">
                              Upload &amp; Share Class Notes (PDF / Slides / Docs)
                            </label>
                            <Input
                              placeholder="Notes Title"
                              value={noteDraft.title}
                              onChange={(e) =>
                                setClassNotesDraft((prev) => ({
                                  ...prev,
                                  [lc.id]: { ...noteDraft, title: e.target.value },
                                }))
                              }
                            />
                            <div className="flex items-center gap-2">
                              <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-semibold cursor-pointer hover:bg-slate-100">
                                {uploadingClassNoteId === lc.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Upload className="h-3.5 w-3.5" />
                                )}
                                Upload Notes File
                                <input
                                  type="file"
                                  accept=".pdf,.ppt,.pptx,.doc,.docx,.txt,.zip"
                                  className="hidden"
                                  onChange={(e) => {
                                    const file = e.target.files?.[0];
                                    if (!file) return;
                                    void uploadDocumentFile(
                                      file,
                                      (url, fname) =>
                                        setClassNotesDraft((prev) => ({
                                          ...prev,
                                          [lc.id]: {
                                            url,
                                            title: noteDraft.title || fname,
                                          },
                                        })),
                                      (b) => setUploadingClassNoteId(b ? lc.id : null)
                                    );
                                    e.target.value = "";
                                  }}
                                />
                              </label>
                              <Input
                                placeholder="Or paste Notes URL"
                                value={noteDraft.url}
                                onChange={(e) =>
                                  setClassNotesDraft((prev) => ({
                                    ...prev,
                                    [lc.id]: { ...noteDraft, url: e.target.value },
                                  }))
                                }
                                className="flex-1"
                              />
                            </div>
                            {lc.notes_url && (
                              <a
                                href={lc.notes_url}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 hover:underline"
                              >
                                <Download className="h-3 w-3" /> Shared Notes Attached ✓
                              </a>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            onClick={() =>
                              facultyAction(
                                {
                                  action: "upload_live_class_media",
                                  classId: lc.id,
                                  recordedVideoUrl: vidDraft,
                                  notesUrl: noteDraft.url,
                                  notesTitle: noteDraft.title,
                                },
                                "Recording & Notes Saved"
                              )
                            }
                          >
                            Save Recording &amp; Notes
                          </Button>
                          {lc.status !== "completed" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                facultyAction(
                                  {
                                    action: "upload_live_class_media",
                                    classId: lc.id,
                                    status: "completed",
                                  },
                                  "Class Marked Completed"
                                )
                              }
                            >
                              Mark Class Completed
                            </Button>
                          )}
                        </div>
                      </Card>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {tab === "courses" && (
            <div className="space-y-6">
              {/* Sub-Lecturers Management */}
              <Card className="p-5 space-y-4">
                <div>
                  <h3 className="font-bold text-base flex items-center gap-2">
                    <Users className="h-4 w-4 text-[#2F71E3]" />
                    Paid Course Lecturers &amp; Sub-Lecturers
                  </h3>
                  <p className="text-xs text-slate-500">
                    Each paid course has a specific primary lecturer and optional sub-lecturers to co-teach live sessions.
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {data.courses.map((c) => {
                    const subs = (data.subLecturers || []).filter((s) => s.course_id === c.id);
                    return (
                      <div key={c.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                        <div>
                          <Badge variant="cyan">{c.course_code}</Badge>
                          <h4 className="font-bold text-sm mt-1">{c.title}</h4>
                          <p className="text-xs text-slate-500">
                            Specific Lecturer: <strong>{c.primary_lecturer_name || user.full_name}</strong>
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {subs.length === 0 ? (
                            <span className="text-[11px] text-slate-400">No sub-lecturers added</span>
                          ) : (
                            subs.map((s) => (
                              <span
                                key={s.id}
                                className="inline-flex items-center gap-1 rounded-full bg-violet-50 dark:bg-violet-950/40 border border-violet-200 dark:border-violet-800 px-2.5 py-1 text-[11px] font-semibold"
                              >
                                {s.full_name}
                                <button
                                  type="button"
                                  onClick={() =>
                                    facultyAction(
                                      { action: "remove_sub_lecturer", courseId: c.id, lecturerId: s.lecturer_id },
                                      "Sub-Lecturer Removed"
                                    )
                                  }
                                  className="text-rose-500 hover:text-rose-700 ml-1 cursor-pointer"
                                  title="Remove sub-lecturer"
                                >
                                  ×
                                </button>
                              </span>
                            ))
                          )}
                        </div>
                        <div className="flex gap-2">
                          <Select
                            value={subLecturerPick[c.id] || ""}
                            onChange={(e) =>
                              setSubLecturerPick((prev) => ({ ...prev, [c.id]: e.target.value }))
                            }
                            className="h-8 text-xs flex-1"
                          >
                            <option value="">Add Sub-Lecturer...</option>
                            {(data.availableFaculty || [])
                              .filter(
                                (f) =>
                                  f.id !== c.instructor_id &&
                                  !subs.some((s) => s.lecturer_id === f.id)
                              )
                              .map((f) => (
                                <option key={f.id} value={f.id}>
                                  {f.full_name} ({f.email})
                                </option>
                              ))}
                          </Select>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              const lid = subLecturerPick[c.id];
                              if (!lid) return;
                              void facultyAction(
                                { action: "add_sub_lecturer", courseId: c.id, lecturerId: lid },
                                "Sub-Lecturer Added"
                              );
                            }}
                          >
                            <UserPlus className="h-3.5 w-3.5" /> Add
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <Card className="p-5 space-y-3">
                  <h3 className="font-bold">1. Add Course Module</h3>
                  <Select
                    value={modForm.courseId}
                    onChange={(e) => setModForm({ ...modForm, courseId: e.target.value })}
                  >
                    <option value="">Select Paid Course</option>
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
                  <h3 className="font-bold">2. Upload Live Recorded / Lecture Video</h3>
                  <Select
                    value={lessonForm.courseId}
                    onChange={(e) => setLessonForm({ ...lessonForm, courseId: e.target.value })}
                  >
                    <option value="">Select Paid Course</option>
                    {data.courses.map((c) => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </Select>
                  <Select
                    value={lessonForm.moduleId}
                    onChange={(e) => setLessonForm({ ...lessonForm, moduleId: e.target.value })}
                  >
                    <option value="">Auto-Select Module (or pick)</option>
                    {data.modules
                      .filter((m) => !lessonForm.courseId || m.course_id === lessonForm.courseId)
                      .map((m) => (
                        <option key={m.id} value={m.id}>{m.course_title} — {m.title}</option>
                      ))}
                  </Select>
                  <Input
                    placeholder="Video / Session Title"
                    value={lessonForm.title}
                    onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })}
                  />
                  <Select
                    value={lessonForm.lessonType}
                    onChange={(e) => setLessonForm({ ...lessonForm, lessonType: e.target.value })}
                  >
                    <option value="video">Recorded Live Class Video</option>
                    <option value="live">Live Teaching Session Link</option>
                    <option value="lab">Guided Lab</option>
                  </Select>
                  <VideoUploader
                    label={
                      lessonForm.lessonType === "live"
                        ? "Live Session Link or Local Video"
                        : "Upload Local Video or Paste Video Link"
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
                        "Video Lecture Published"
                      );
                      if (ok) {
                        setLessonForm((p) => ({ ...p, title: "", videoUrl: "" }));
                      }
                    }}
                  >
                    Publish Video
                  </Button>
                </Card>

                <Card className="p-5 space-y-3">
                  <h3 className="font-bold">3. Upload &amp; Share Notes (PDF / Slides)</h3>
                  <Select
                    value={matForm.courseId}
                    onChange={(e) => setMatForm({ ...matForm, courseId: e.target.value })}
                  >
                    <option value="">Select Paid Course</option>
                    {data.courses.map((c) => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </Select>
                  <Select
                    value={matForm.moduleId}
                    onChange={(e) => setMatForm({ ...matForm, moduleId: e.target.value })}
                  >
                    <option value="">Auto-Select Module (or pick)</option>
                    {data.modules
                      .filter((m) => !matForm.courseId || m.course_id === matForm.courseId)
                      .map((m) => (
                        <option key={m.id} value={m.id}>{m.title}</option>
                      ))}
                  </Select>
                  <Select
                    value={matForm.materialType}
                    onChange={(e) => setMatForm({ ...matForm, materialType: e.target.value })}
                  >
                    <option value="notes">Class Notes</option>
                    <option value="pdf">PDF Reference</option>
                    <option value="slides">Presentation Slides</option>
                    <option value="code">Source Code / Lab Pack</option>
                  </Select>
                  <Input
                    placeholder="Notes Title"
                    value={matForm.title}
                    onChange={(e) => setMatForm({ ...matForm, title: e.target.value })}
                  />
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
                      {uploadingNote ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      Choose Notes File
                      <input
                        type="file"
                        accept=".pdf,.ppt,.pptx,.doc,.docx,.txt,.zip"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          void uploadDocumentFile(
                            file,
                            (url, fname) =>
                              setMatForm((p) => ({
                                ...p,
                                fileUrl: url,
                                title: p.title || fname,
                              })),
                            setUploadingNote
                          );
                          e.target.value = "";
                        }}
                      />
                    </label>
                    <Input
                      placeholder="Or paste URL"
                      value={matForm.fileUrl}
                      onChange={(e) => setMatForm({ ...matForm, fileUrl: e.target.value })}
                      className="flex-1"
                    />
                  </div>
                  <Button
                    size="sm"
                    onClick={async () => {
                      const ok = await facultyAction(
                        { action: "add_material", ...matForm },
                        "Notes Shared"
                      );
                      if (ok) setMatForm((p) => ({ ...p, title: "", fileUrl: "" }));
                    }}
                  >
                    Share Notes
                  </Button>
                </Card>
              </div>

              {(data.materials || []).length > 0 && (
                <Card className="p-5 space-y-3">
                  <h3 className="font-bold text-base">Shared Notes &amp; Study Files ({(data.materials || []).length})</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {(data.materials || []).map((mat) => (
                      <a
                        key={mat.id}
                        href={mat.file_url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between rounded-xl border p-3 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      >
                        <div>
                          <p className="font-bold">{mat.title}</p>
                          <p className="text-slate-500">
                            {mat.course_title} • {mat.material_type.toUpperCase()}
                          </p>
                        </div>
                        <Download className="h-4 w-4 text-[#2F71E3]" />
                      </a>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          )}

          {tab === "assignments" && (
            <div className="space-y-6">
              <Card className="p-6 space-y-4">
                <div>
                  <h3 className="font-bold text-lg">
                    Schedule Final Course Certification Test (40% Minimum Pass)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Schedule the final assessment on a specific date. Students who score at least the minimum pass % (default 40%) unlock course completion and their certificate.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <Select
                    value={testForm.courseId}
                    onChange={(e) => setTestForm({ ...testForm, courseId: e.target.value })}
                  >
                    <option value="">Select Paid Course</option>
                    {data.courses.map((c) => (
                      <option key={c.id} value={c.id}>{c.title}</option>
                    ))}
                  </Select>
                  <Input
                    placeholder="Test Title (e.g. Final Certification Test)"
                    value={testForm.title}
                    onChange={(e) => setTestForm({ ...testForm, title: e.target.value })}
                  />
                  <Input
                    type="date"
                    value={testForm.scheduledDate}
                    onChange={(e) => setTestForm({ ...testForm, scheduledDate: e.target.value })}
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      type="number"
                      min={40}
                      max={100}
                      placeholder="Pass % (40)"
                      value={testForm.passPercentage}
                      onChange={(e) => setTestForm({ ...testForm, passPercentage: e.target.value })}
                    />
                    <Input
                      type="number"
                      min={10}
                      max={180}
                      placeholder="Mins"
                      value={testForm.durationMinutes}
                      onChange={(e) => setTestForm({ ...testForm, durationMinutes: e.target.value })}
                    />
                  </div>
                </div>
                <Textarea
                  placeholder="Final test syllabus & instructions..."
                  value={testForm.description}
                  onChange={(e) => setTestForm({ ...testForm, description: e.target.value })}
                />
                <Button
                  size="sm"
                  onClick={() =>
                    facultyAction({ action: "schedule_final_test", ...testForm }, "Final Test Scheduled")
                  }
                >
                  <Award className="h-4 w-4" /> Schedule Final Test
                </Button>
              </Card>

              {(data.finalTests || []).length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(data.finalTests || []).map((ft) => (
                    <Card key={ft.id} className="p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="purple">Min Pass: {Math.round(Number(ft.pass_percentage))}%</Badge>
                        {ft.scheduled_at && (
                          <Badge variant="cyan">
                            Test Date: {formatDate(ft.scheduled_at)}
                          </Badge>
                        )}
                      </div>
                      <h4 className="font-bold text-sm">{ft.title}</h4>
                      <p className="text-xs text-slate-500">
                        {ft.course_title} • {ft.questions_count} Questions • {ft.duration_minutes} mins •{" "}
                        {ft.attempts_count} attempts
                      </p>
                    </Card>
                  ))}
                </div>
              )}

              <Card className="p-6 space-y-3">
                <h3 className="font-bold text-lg">Create Course Assignment (For Mentor Tracking)</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Select
                    value={assignForm.courseId}
                    onChange={(e) => setAssignForm({ ...assignForm, courseId: e.target.value })}
                  >
                    <option value="">Select Paid Course</option>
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
