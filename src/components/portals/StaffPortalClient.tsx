"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  Calendar,
  FileText,
  Layers,
  LayoutDashboard,
  Megaphone,
  PlusCircle,
  Users,
  Video,
} from "lucide-react";
import { PortalShell, type PortalNavItem } from "@/components/layouts/PortalShell";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { formatDate } from "@/lib/utils";
import type { SessionUser } from "@/types";

interface StaffData {
  stats: {
    assignedCourses: number;
    enrolledStudents: number;
    activeModules: number;
    totalMaterials: number;
    totalAssignments: number;
  };
  courses: Array<{
    id: string;
    course_code: string;
    title: string;
    duration: string;
    status: string;
    is_published: boolean;
    enrolled_count: number;
  }>;
  modules: Array<{ id: string; course_id: string; module_order: number; title: string; course_title: string }>;
  lessons: Array<{ id: string; title: string; lesson_type: string; module_title: string; course_title: string }>;
  materials: Array<{ id: string; title: string; material_type: string; module_title: string; course_title: string }>;
  assignments: Array<{ id: string; title: string; course_title: string; submission_count: number; due_date: string | null }>;
  students: Array<{ id: string; full_name: string; email: string; course_title: string; progress_percent: string; status: string }>;
  workshops: Array<{ id: string; title: string; speaker_name: string; workshop_date: string; mode: string }>;
  announcements: Array<{ id: string; title: string; content: string; created_at: string }>;
}

export function StaffPortalClient({ user }: { user: SessionUser }) {
  const { toast } = useToast();
  const [tab, setTab] = useState("overview");
  const [data, setData] = useState<StaffData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [proposal, setProposal] = useState({ courseCode: "", title: "", description: "", duration: "6 Weeks", feeAmount: "2999" });
  const [modForm, setModForm] = useState({ courseId: "", title: "", description: "" });
  const [lessonForm, setLessonForm] = useState({ moduleId: "", title: "", lessonType: "video", videoUrl: "", textContent: "", meetingLink: "" });
  const [matForm, setMatForm] = useState({ courseId: "", moduleId: "", title: "", fileUrl: "" });
  const [assignForm, setAssignForm] = useState({ courseId: "", title: "", description: "", dueDate: "" });
  const [annForm, setAnnForm] = useState({ courseId: "", title: "", content: "" });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/staff/overview");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load staff portal");
      setData(json);
      if (json.courses?.[0]) {
        const cid = json.courses[0].id;
        setModForm((p) => ({ ...p, courseId: p.courseId || cid }));
        setMatForm((p) => ({ ...p, courseId: p.courseId || cid }));
        setAssignForm((p) => ({ ...p, courseId: p.courseId || cid }));
        setAnnForm((p) => ({ ...p, courseId: p.courseId || cid }));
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

  const staffAction = async (payload: unknown, title: string) => {
    const res = await fetch("/api/staff/actions", {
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

  const navItems: PortalNavItem[] = [
    { id: "overview", label: "Instructor Dashboard", icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: "courses", label: "Assigned Courses", icon: <BookOpen className="h-4 w-4" /> },
    { id: "content", label: "Modules, Videos & PDFs", icon: <Video className="h-4 w-4" /> },
    { id: "assignments", label: "Assignments & Exams", icon: <FileText className="h-4 w-4" /> },
    { id: "students", label: "Enrolled Students", icon: <Users className="h-4 w-4" /> },
    { id: "announcements", label: "Announcements & Workshops", icon: <Megaphone className="h-4 w-4" /> },
  ];

  return (
    <PortalShell
      user={user}
      portalLabel="Staff / Instructor Portal"
      navItems={navItems}
      activeTab={tab}
      onTabChange={setTab}
    >
      {loading && !data ? (
        <LoadingState label="Loading Instructor Workspace..." />
      ) : error ? (
        <ErrorState message={error} onRetry={loadData} />
      ) : data ? (
        <div className="space-y-6">
          {tab === "overview" && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-extrabold">Instructor Studio — {user.full_name}</h2>
                <p className="text-xs text-slate-500">
                  Manage curriculum for your Admin-assigned courses. Course publishing requires Admin approval.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                {[
                  { label: "Assigned Courses", val: data.stats.assignedCourses },
                  { label: "Enrolled Students", val: data.stats.enrolledStudents },
                  { label: "Active Modules", val: data.stats.activeModules },
                  { label: "Study Materials", val: data.stats.totalMaterials },
                  { label: "Assignments", val: data.stats.totalAssignments },
                ].map((k) => (
                  <Card key={k.label} className="p-4">
                    <p className="text-xs text-slate-500">{k.label}</p>
                    <p className="text-2xl font-extrabold mt-1">{k.val}</p>
                  </Card>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {data.courses.map((c) => (
                  <Card key={c.id} className="p-5 flex items-center justify-between">
                    <div>
                      <div className="flex gap-2">
                        <Badge variant="cyan">{c.course_code}</Badge>
                        <Badge variant={c.is_published ? "success" : "warning"}>
                          {c.status}
                        </Badge>
                      </div>
                      <h3 className="font-bold mt-1">{c.title}</h3>
                      <p className="text-xs text-slate-500">{c.duration} • {c.enrolled_count} enrolled</p>
                    </div>
                    <Layers className="h-6 w-6 text-violet-600" />
                  </Card>
                ))}
              </div>
            </div>
          )}

          {tab === "courses" && (
            <Card className="p-6 space-y-4">
              <h3 className="font-bold text-lg flex items-center gap-2">
                <PlusCircle className="h-5 w-5 text-violet-600" />
                Propose New Course (Requires Admin Approval to Publish)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <Input
                  placeholder="Code (e.g. SKL-GO-101)"
                  value={proposal.courseCode}
                  onChange={(e) => setProposal({ ...proposal, courseCode: e.target.value })}
                />
                <Input
                  placeholder="Course Title"
                  value={proposal.title}
                  onChange={(e) => setProposal({ ...proposal, title: e.target.value })}
                />
                <Input
                  placeholder="Duration"
                  value={proposal.duration}
                  onChange={(e) => setProposal({ ...proposal, duration: e.target.value })}
                />
                <Input
                  placeholder="Proposed Fee INR"
                  type="number"
                  value={proposal.feeAmount}
                  onChange={(e) => setProposal({ ...proposal, feeAmount: e.target.value })}
                />
              </div>
              <Textarea
                placeholder="Course syllabus overview..."
                value={proposal.description}
                onChange={(e) => setProposal({ ...proposal, description: e.target.value })}
              />
              <Button
                onClick={async () => {
                  const ok = await staffAction(
                    { action: "propose_course", ...proposal },
                    "Proposal Submitted to Admin"
                  );
                  if (ok)
                    setProposal({ courseCode: "", title: "", description: "", duration: "6 Weeks", feeAmount: "2999" });
                }}
              >
                Submit Proposal for Admin Approval
              </Button>
            </Card>
          )}

          {tab === "content" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <Card className="p-5 space-y-3">
                <h3 className="font-bold">1. Create Module</h3>
                <Select
                  value={modForm.courseId}
                  onChange={(e) => setModForm({ ...modForm, courseId: e.target.value })}
                >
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
                  onClick={() => staffAction({ action: "create_module", ...modForm }, "Module Added")}
                >
                  Add Module
                </Button>
              </Card>

              <Card className="p-5 space-y-3">
                <h3 className="font-bold">2. Add Video / Live Lecture</h3>
                <Select
                  value={lessonForm.moduleId}
                  onChange={(e) => setLessonForm({ ...lessonForm, moduleId: e.target.value })}
                >
                  {data.modules.map((m) => (
                    <option key={m.id} value={m.id}>{m.course_title} — {m.title}</option>
                  ))}
                </Select>
                <Input
                  placeholder="Lesson Title"
                  value={lessonForm.title}
                  onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })}
                />
                <Select
                  value={lessonForm.lessonType}
                  onChange={(e) => setLessonForm({ ...lessonForm, lessonType: e.target.value })}
                >
                  <option value="video">Recorded Video Lecture</option>
                  <option value="live">Live Lecture</option>
                  <option value="reading">Reading & Text</option>
                  <option value="lab">Hands-On Lab</option>
                </Select>
                <Input
                  placeholder="Video URL / Live Meeting Link"
                  value={lessonForm.videoUrl}
                  onChange={(e) => setLessonForm({ ...lessonForm, videoUrl: e.target.value })}
                />
                <Button
                  size="sm"
                  onClick={() => staffAction({ action: "create_lesson", ...lessonForm }, "Lecture Uploaded")}
                >
                  Publish Lesson
                </Button>
              </Card>

              <Card className="p-5 space-y-3">
                <h3 className="font-bold">3. Upload PDF Study Material</h3>
                <Select
                  value={matForm.courseId}
                  onChange={(e) => setMatForm({ ...matForm, courseId: e.target.value })}
                >
                  {data.courses.map((c) => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </Select>
                <Select
                  value={matForm.moduleId}
                  onChange={(e) => setMatForm({ ...matForm, moduleId: e.target.value })}
                >
                  {data.modules.map((m) => (
                    <option key={m.id} value={m.id}>{m.title}</option>
                  ))}
                </Select>
                <Input
                  placeholder="PDF Title"
                  value={matForm.title}
                  onChange={(e) => setMatForm({ ...matForm, title: e.target.value })}
                />
                <Input
                  placeholder="PDF URL (optional — auto-generates Grindit Up PDF if blank)"
                  value={matForm.fileUrl}
                  onChange={(e) => setMatForm({ ...matForm, fileUrl: e.target.value })}
                />
                <Button
                  size="sm"
                  onClick={() => staffAction({ action: "add_material", ...matForm }, "PDF Material Added")}
                >
                  Upload Material
                </Button>
              </Card>
            </div>
          )}

          {tab === "assignments" && (
            <div className="space-y-6">
              <Card className="p-6 space-y-3">
                <h3 className="font-bold text-lg">Create Course Assignment</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Select
                    value={assignForm.courseId}
                    onChange={(e) => setAssignForm({ ...assignForm, courseId: e.target.value })}
                  >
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
                  placeholder="Assignment instructions & rubric..."
                  value={assignForm.description}
                  onChange={(e) => setAssignForm({ ...assignForm, description: e.target.value })}
                />
                <Button
                  size="sm"
                  onClick={() =>
                    staffAction({ action: "create_assignment", ...assignForm }, "Assignment Posted")
                  }
                >
                  Publish Assignment & Notify Students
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

          {tab === "students" && (
            <Card className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-left text-xs uppercase text-slate-500">
                  <tr>
                    <th className="p-4">Student</th>
                    <th className="p-4">Email</th>
                    <th className="p-4">Course</th>
                    <th className="p-4">Progress</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.students.map((st, idx) => (
                    <tr key={`${st.id}-${idx}`}>
                      <td className="p-4 font-semibold">{st.full_name}</td>
                      <td className="p-4 text-slate-500">{st.email}</td>
                      <td className="p-4">{st.course_title}</td>
                      <td className="p-4 font-bold">{Math.round(Number(st.progress_percent))}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}

          {tab === "announcements" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="p-6 space-y-3">
                <h3 className="font-bold text-lg">Post Course Announcement</h3>
                <Select
                  value={annForm.courseId}
                  onChange={(e) => setAnnForm({ ...annForm, courseId: e.target.value })}
                >
                  {data.courses.map((c) => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </Select>
                <Input
                  placeholder="Announcement Title"
                  value={annForm.title}
                  onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })}
                />
                <Textarea
                  placeholder="Message for enrolled students..."
                  value={annForm.content}
                  onChange={(e) => setAnnForm({ ...annForm, content: e.target.value })}
                />
                <Button
                  size="sm"
                  onClick={() =>
                    staffAction({ action: "add_announcement", ...annForm }, "Announcement Published")
                  }
                >
                  Publish Announcement
                </Button>
              </Card>

              <Card className="p-6 space-y-3">
                <h3 className="font-bold text-lg flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-cyan-500" /> Upcoming Workshops
                </h3>
                {data.workshops.map((w) => (
                  <div key={w.id} className="rounded-xl border p-3 text-xs">
                    <p className="font-bold text-sm">{w.title}</p>
                    <p className="text-slate-500">
                      {w.speaker_name} • {formatDate(w.workshop_date)} • {w.mode}
                    </p>
                  </div>
                ))}
              </Card>
            </div>
          )}
        </div>
      ) : null}
    </PortalShell>
  );
}
