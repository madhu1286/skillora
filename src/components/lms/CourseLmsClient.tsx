"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  FileText,
  HelpCircle,
  Lock,
  LogOut,
  MessageCircle,
  MessageSquare,
  PlayCircle,
  ShieldCheck,
  Star,
  Timer,
  UserCheck,
  Video,
} from "lucide-react";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { isDirectVideoUrl } from "@/components/ui/video-uploader";
import { useToast } from "@/components/ui/toast";
import {
  getModuleWeekWindowStatus,
  resolveModuleWeekNumber,
} from "@/lib/courses/week-schedule";

interface LmsPayload {
  course: {
    id: string;
    title: string;
    slug: string;
    description: string;
    duration: string;
    fee_amount?: string;
    instructor_name?: string | null;
    whatsapp_group_link?: string | null;
    camera_verification_required: boolean;
  };
  subLecturers?: Array<{ id: string; full_name: string; email: string }>;
  liveClasses?: Array<{
    id: string;
    module_id: string | null;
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
  }>;
  enrollment: {
    id?: string;
    status: string;
    progress_percent: string;
    mentor_id?: string | null;
    mentor_name?: string | null;
    enrolled_at?: string | null;
  } | null;
  availableMentors?: Array<{
    id: string;
    display_name: string;
    specialization: string;
  }>;
  modules: Array<{
    id: string;
    module_order: number;
    week_number?: number | null;
    title: string;
    description: string;
    introduction: string;
    learning_objectives: string[];
    estimated_minutes: number;
  }>;
  lessons: Array<{
    id: string;
    module_id: string;
    lesson_order: number;
    title: string;
    lesson_type: string;
    video_url: string | null;
    file_url: string | null;
    text_content: string | null;
    practical_example: string | null;
    duration_minutes: number;
    meeting_link: string | null;
  }>;
  lessonProgress: Array<{ lesson_id: string; completed: boolean }>;
  materials: Array<{
    id: string;
    module_id: string;
    title: string;
    material_type: string;
    file_url: string;
  }>;
  practiceQuestions: Array<{
    quiz_id: string;
    module_id: string;
    title: string;
    question_id: string;
    difficulty: "easy" | "medium" | "hard";
    question_text: string;
    options: string[];
  }>;
  examinations: Array<{
    id: string;
    module_id: string | null;
    title: string;
    description: string;
    is_final_exam: boolean;
    duration_minutes: number;
    pass_percentage: string;
    max_attempts: number;
    camera_required: boolean;
    scheduled_at?: string | null;
    questions: Array<{
      id: string;
      difficulty: string;
      question_type?: "quiz" | "text" | "programming";
      question_text: string;
      options: string[];
      programming_language?: string | null;
      starter_code?: string | null;
    }>;
  }>;
  attempts: Array<{
    id: string;
    exam_id: string;
    attempt_number: number;
    score_percent: string;
    passed: boolean;
    submitted_at: string;
  }>;
  assignments: Array<{
    id: string;
    module_id: string | null;
    title: string;
    description: string;
    due_date: string | null;
    max_score: number;
  }>;
  submissions: Array<{
    assignment_id: string;
    status: string;
    submission_text: string | null;
    file_url: string | null;
    score: number | null;
    feedback: string | null;
    remarks: string | null;
  }>;
  forumThreads: Array<{
    id: string;
    title: string;
    content: string;
    author_name: string;
    author_role: string;
    created_at: string;
  }>;
  forumReplies: Array<{
    id: string;
    thread_id: string;
    content: string;
    author_name: string;
    author_role: string;
    is_answer: boolean;
  }>;
  certificate: {
    certificate_code: string;
    status: string;
    qr_verify_url: string;
    pdf_url: string;
  } | null;
  eligibility: {
    eligible: boolean;
    reasons: string[];
    details: {
      isFreeCourse?: boolean;
      isPaidLiveCourse?: boolean;
      requiredExamPassPercent?: number;
      scheduledTestDate?: string | null;
      modulesCompleted?: number;
      totalModules?: number;
      requiredModules?: number;
      lessonsCompleted: number;
      totalLessons: number;
      examsPassed: number;
      totalExams: number;
      assignmentsApproved: number;
      totalAssignments: number;
      moduleAssignmentsAttempted?: number;
      totalModuleAssignments?: number;
      requiredModuleAssignments?: number;
      finalAssignmentsCompleted?: number;
      totalFinalAssignments?: number;
      cameraVerified: boolean;
    };
  };
}

export function CourseLmsClient({ slug }: { slug: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [data, setData] = useState<LmsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeModuleIdx, setActiveModuleIdx] = useState(0);
  const [expandedWeek, setExpandedWeek] = useState<number>(1);
  const [activeSubmoduleIdx, setActiveSubmoduleIdx] = useState(0);
  const [subTab, setSubTab] = useState<
    "learn" | "live" | "practice" | "exam" | "assignments" | "forum" | "certificate"
  >("learn");

  // Practice Quiz state
  const [practiceAnswers, setPracticeAnswers] = useState<Record<string, number>>({});
  const [practiceResult, setPracticeResult] = useState<{
    correctCount: number;
    totalQuestions: number;
    results: Array<{ questionId: string; isCorrect: boolean; explanation: string; correctIndex: number }>;
  } | null>(null);

  // Main Exam + Camera Proctoring state
  const [examStarted, setExamStarted] = useState(false);
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [shuffledQuestions, setShuffledQuestions] = useState<
    Array<{
      id: string;
      question_type: "quiz" | "text" | "programming";
      question_text: string;
      programming_language: string | null;
      starter_code: string | null;
      shuffledOptions: Array<{ text: string; origIndex: number }>;
    }>
  >([]);
  const [examAnswers, setExamAnswers] = useState<Record<string, number | string>>({});
  const [examFilter, setExamFilter] = useState<"all" | "final">("all");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [examOutcome, setExamOutcome] = useState<{
    scorePercent: number;
    passed: boolean;
    passBar: number;
    correctCount: number;
    totalQuestions: number;
    results?: Array<{
      questionId: string;
      questionText?: string;
      questionType?: string;
      isCorrect: boolean;
      selectedText?: string;
      correctText?: string;
      referenceAnswer?: string;
      explanation?: string;
    }>;
  } | null>(null);

  // Camera assessment state
  const [cameraConsent, setCameraConsent] = useState(false);
  const [verificationMethod, setVerificationMethod] = useState<"camera" | "alternative_proctor_code">("camera");
  const [proctorCode, setProctorCode] = useState("");
  const [snapshotUrl, setSnapshotUrl] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [interruptions, setInterruptions] = useState(0);
  const [integrityEvents, setIntegrityEvents] = useState<Array<{ time: string; event: string }>>([]);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Assignment & Forum forms
  const [assignText, setAssignText] = useState<Record<string, string>>({});
  const [assignUrl, setAssignUrl] = useState<Record<string, string>>({});
  const [forumTitle, setForumTitle] = useState("");
  const [forumContent, setForumContent] = useState("");
  const [replyContent, setReplyContent] = useState<Record<string, string>>({});
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: "", comment: "" });
  const [chosenMentorId, setChosenMentorId] = useState("");
  const [savingMentor, setSavingMentor] = useState(false);

  const loadCourse = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/student/course/${encodeURIComponent(slug)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Unable to load course LMS");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error");
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadCourse();
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [loadCourse]);

  // Countdown & Focus Interruption Monitor while exam is active
  useEffect(() => {
    if (!examStarted) return;
    const timer = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    const onBlur = () => {
      setInterruptions((n) => n + 1);
      setIntegrityEvents((ev) => [
        ...ev,
        { time: new Date().toISOString(), event: "Window focus lost during exam" },
      ]);
    };
    window.addEventListener("blur", onBlur);
    return () => {
      clearInterval(timer);
      window.removeEventListener("blur", onBlur);
    };
  }, [examStarted]);

  const startCameraPreview = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraActive(true);
      toast({ type: "success", title: "Camera Ready", description: "Preview active. Capture initial verification photo before starting." });
    } catch {
      toast({
        type: "error",
        title: "Camera Unavailable",
        description: "You can switch to Alternative Proctor Code verification below.",
      });
    }
  };

  const captureSnapshot = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 240;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL("image/jpeg", 0.7);
      setSnapshotUrl(url);
      toast({ type: "success", title: "Verification Snapshot Captured" });
    }
  };

  const beginExam = async (exam: LmsPayload["examinations"][0]) => {
    let targetExam = exam;
    try {
      const freshRes = await fetch(`/api/student/course/${encodeURIComponent(slug)}`);
      if (freshRes.ok) {
        const freshJson: LmsPayload = await freshRes.json();
        setData(freshJson);
        targetExam =
          freshJson.examinations.find((e) => e.id === exam.id) || exam;
      }
    } catch {
      // Fall back to already-loaded exam
    }

    if (targetExam.camera_required) {
      if (!cameraConsent) {
        toast({ type: "error", title: "Consent Required", description: "Please read the privacy notice and check consent first." });
        return;
      }
      if (verificationMethod === "camera" && !snapshotUrl) {
        toast({ type: "error", title: "Verification Snapshot Required", description: "Capture your initial verification photo or use Alternative Verification." });
        return;
      }
      if (verificationMethod === "alternative_proctor_code" && proctorCode.trim().length < 4) {
        toast({ type: "error", title: "Enter Proctor Code", description: "Enter your institutional proctor verification code (min 4 chars)." });
        return;
      }
    }

    const validQuestions = (targetExam.questions || []).filter((q) => q && q.id);
    if (validQuestions.length === 0) {
      toast({ type: "error", title: "Quiz Unavailable", description: "This quiz has no questions configured yet." });
      return;
    }

    const initialAnswers: Record<string, number | string> = {};
    const prepared = validQuestions.map((q) => {
      const qType = (q.question_type || "quiz") as "quiz" | "text" | "programming";
      if (qType === "programming" && q.starter_code) {
        initialAnswers[q.id] = q.starter_code;
      } else if (qType === "text" || qType === "programming") {
        initialAnswers[q.id] = "";
      }
      const parsedOptions = Array.isArray(q.options) ? q.options : [];
      return {
        id: q.id,
        question_type: qType,
        question_text: q.question_text,
        programming_language: q.programming_language || "javascript",
        starter_code: q.starter_code || null,
        shuffledOptions:
          qType === "quiz"
            ? parsedOptions.map((text, origIndex) => ({ text, origIndex }))
            : [],
      };
    });

    setSelectedExamId(targetExam.id);
    setShuffledQuestions(prepared);
    setExamAnswers(initialAnswers);
    setExamOutcome(null);
    setInterruptions(0);
    setIntegrityEvents([]);
    setSecondsLeft(targetExam.duration_minutes * 60);
    setExamStarted(true);
  };

  const submitExam = async () => {
    if (!data || !selectedExamId) return;
    const answerMeta = shuffledQuestions.map((q) => {
      const val = examAnswers[q.id];
      const matchedOpt =
        q.question_type === "quiz"
          ? q.shuffledOptions.find((o) => o.origIndex === Number(val))
          : undefined;
      return {
        questionId: q.id,
        questionText: q.question_text,
        value: val,
        selectedText: matchedOpt?.text,
      };
    });

    const res = await fetch("/api/student/exams/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        examId: selectedExamId,
        courseId: data.course.id,
        answers: examAnswers,
        answerMeta,
        cameraConsent,
        verificationMethod,
        snapshotDataUrl: snapshotUrl,
        interruptionCount: interruptions,
        integrityEvents,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      toast({ type: "error", title: "Exam Error", description: json.error });
      return;
    }
    setExamStarted(false);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    setCameraActive(false);
    setExamOutcome(json);
    toast({
      type: json.passed ? "success" : "error",
      title: json.passed
        ? `Passed (${json.scorePercent}%)`
        : `Score: ${json.scorePercent}% (Need ${json.passBar ?? 40}%)`,
      description: json.issuedCertificate
        ? `Certificate ${json.issuedCertificate.certificate_code} issued!`
        : undefined,
    });
    await loadCourse();
  };

  if (loading) return <LoadingState label="Loading Course LMS..." />;
  if (error) return <div className="p-8 max-w-3xl mx-auto"><ErrorState message={error} onRetry={loadCourse} /></div>;
  if (!data) return null;

  const activeMod = data.modules[activeModuleIdx];
  const modLessons = data.lessons.filter((l) => l.module_id === activeMod?.id);
  const safeSubIdx =
    modLessons.length > 0 ? Math.min(activeSubmoduleIdx, modLessons.length - 1) : 0;
  const activeLesson = modLessons[safeSubIdx] ?? null;
  const modMaterials = data.materials.filter((m) => m.module_id === activeMod?.id);
  const modPractice = data.practiceQuestions.filter((p) => p.module_id === activeMod?.id);
  const modOwnExams = data.examinations.filter((e) => e.module_id === activeMod?.id && !e.is_final_exam);
  const finalCourseExams = data.examinations.filter((e) => e.is_final_exam);
  const modExams =
    examFilter === "final"
      ? finalCourseExams
      : data.examinations.filter(
          (e) =>
            e.module_id === activeMod?.id ||
            (e.is_final_exam && activeModuleIdx === data.modules.length - 1)
        );
  const completedLessonIds = new Set(
    data.lessonProgress.filter((p) => p.completed).map((p) => p.lesson_id)
  );

  const isModuleSubmodulesComplete = (moduleId: string) => {
    const items = data.lessons.filter((l) => l.module_id === moduleId);
    return items.length === 0 || items.every((l) => completedLessonIds.has(l.id));
  };

  const getModuleWeekNumber = (m: LmsPayload["modules"][number], fallbackIdx: number) =>
    m.week_number && m.week_number > 0 ? m.week_number : Math.floor(fallbackIdx / 2) + 1;

  const weekNumbers = Array.from(
    new Set(data.modules.map((m, idx) => getModuleWeekNumber(m, idx)))
  ).sort((a, b) => a - b);

  const weekGroups = weekNumbers.map((weekNum) => {
    const modulesInWeek = data.modules
      .map((m, idx) => ({ module: m, idx }))
      .filter(({ module, idx }) => getModuleWeekNumber(module, idx) === weekNum);

    let totalUnits = 0;
    let doneUnits = 0;
    for (const { module } of modulesInWeek) {
      const mLessons = data.lessons.filter((l) => l.module_id === module.id);
      const mQuiz = data.examinations.find((e) => e.module_id === module.id && !e.is_final_exam);
      const mDoneLessons = mLessons.filter((l) => completedLessonIds.has(l.id)).length;
      const mQuizPassed = mQuiz
        ? data.attempts.some((a) => a.exam_id === mQuiz.id && a.passed)
        : false;
      totalUnits += mLessons.length + (mQuiz ? 1 : 0);
      doneUnits += mDoneLessons + (mQuizPassed ? 1 : 0);
    }

    const percent = totalUnits > 0 ? Math.round((doneUnits / totalUnits) * 100) : 0;
    const isComplete = totalUnits > 0 && doneUnits >= totalUnits;
    const weekWindow = getModuleWeekWindowStatus({
      enrolledAt: data.enrollment?.enrolled_at,
      weekNumber: weekNum,
    });
    return { weekNum, modulesInWeek, totalUnits, doneUnits, percent, isComplete, weekWindow };
  });

  const activeWeekNum = activeMod
    ? getModuleWeekNumber(activeMod, Math.max(0, activeModuleIdx))
    : 1;
  const activeWeekWindow = getModuleWeekWindowStatus({
    enrolledAt: data.enrollment?.enrolled_at,
    weekNumber: activeWeekNum,
  });

  const nonFinalExams = data.examinations.filter((e) => !e.is_final_exam);
  const allWeeklyQuizzesPassed =
    nonFinalExams.length === 0 ||
    nonFinalExams.every((ex) => data.attempts.some((a) => a.exam_id === ex.id && a.passed));
  const allCourseLessonsDone =
    data.eligibility.details.totalLessons === 0 ||
    data.eligibility.details.lessonsCompleted >= data.eligibility.details.totalLessons;
  const allWeeksDone = allCourseLessonsDone && allWeeklyQuizzesPassed;

  const overallCourseUnits =
    weekGroups.reduce((sum, w) => sum + w.totalUnits, 0) + finalCourseExams.length;
  const overallCourseDoneUnits =
    weekGroups.reduce((sum, w) => sum + w.doneUnits, 0) +
    finalCourseExams.filter((fe) => data.attempts.some((a) => a.exam_id === fe.id && a.passed)).length;
  const overallCompletionPct =
    overallCourseUnits > 0
      ? Math.round((overallCourseDoneUnits / overallCourseUnits) * 100)
      : Number(data.enrollment?.progress_percent ?? 0) || 0;

  const moduleAssignments = data.assignments.filter((a) => a.module_id !== null);
  const finalAssignments = data.assignments.filter((a) => a.module_id === null);

  const completeSubmoduleAndAdvance = async (lessonId: string) => {
    if (activeWeekWindow.isLocked) {
      toast({
        type: "error",
        title: activeWeekWindow.status === "upcoming" ? "Week Not Yet Open" : "Week Locked (14-Day Window Ended)",
        description:
          activeWeekWindow.status === "upcoming"
            ? `Week ${activeWeekWindow.weekNumber} opens on ${new Date(activeWeekWindow.opensAt).toLocaleDateString()}.`
            : `Week ${activeWeekWindow.weekNumber} locked after 14 days on ${new Date(activeWeekWindow.closesAt).toLocaleDateString()}.`,
      });
      return;
    }
    if (!completedLessonIds.has(lessonId)) {
      const res = await fetch("/api/student/lessons/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonId,
          courseId: data.course.id,
          completed: true,
        }),
      });
      const resJson = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast({
          type: "error",
          title: "Locked",
          description: resJson.error || "Unable to complete lesson",
        });
        return;
      }
      if (resJson?.issuedCertificate) {
        toast({
          type: "success",
          title: "Certificate Unlocked!",
          description: `You reached 80% module completion. Certificate ${resJson.issuedCertificate.certificate_code} issued!`,
        });
      } else {
        toast({ type: "success", title: "Submodule Completed (+15 pts)" });
      }
    }
    await loadCourse();

    if (safeSubIdx + 1 < modLessons.length) {
      setActiveSubmoduleIdx(safeSubIdx + 1);
      return;
    }

    if (modOwnExams.length > 0) {
      setExamFilter("all");
      setSubTab("exam");
      toast({
        type: "info",
        title: "Module Submodules Finished",
        description: `Proceed to the ${activeMod?.title} Quiz.`,
      });
      return;
    }

    if (activeModuleIdx + 1 < data.modules.length) {
      const nextIdx = activeModuleIdx + 1;
      const nextMod = data.modules[nextIdx];
      const nextWeek = getModuleWeekNumber(nextMod, nextIdx);
      const nextLessons = data.lessons.filter((l) => l.module_id === nextMod.id);
      const nextQuiz = data.examinations.find((e) => e.module_id === nextMod.id && !e.is_final_exam);
      setExpandedWeek(nextWeek);
      setActiveModuleIdx(nextIdx);
      setActiveSubmoduleIdx(0);
      if (nextQuiz && nextLessons.length === 0) {
        setExamFilter("all");
        setSubTab("exam");
        toast({
          type: "info",
          title: `Week ${nextWeek} Topic Quiz Unlocked`,
          description: `Complete ${nextMod.title} to finish Week ${nextWeek}.`,
        });
      } else {
        setSubTab("learn");
        toast({
          type: "success",
          title: `Moving to Week ${nextWeek} • ${nextMod.title}`,
        });
      }
      return;
    }

    if (finalCourseExams.length > 0) {
      setExamFilter("final");
      setSubTab("exam");
      toast({
        type: "info",
        title: "All Weeks Completed",
        description: "Proceed to the Final Assessment (20 Quiz Concepts)!",
      });
      return;
    }

    if (finalAssignments.length > 0) {
      setSubTab("assignments");
      toast({
        type: "info",
        title: "All Modules Finished",
        description: "Complete the Final Assignment to finish the course!",
      });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md px-4 sm:px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <Link href="/student">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="h-4 w-4" /> Portal
            </Button>
          </Link>
          <div className="truncate">
            <h1 className="font-bold text-sm sm:text-base truncate">{data.course.title}</h1>
            <p className="text-[11px] text-slate-500 truncate">
              Progress: {Math.round(Number(data.enrollment?.progress_percent || 0))}%
              {data.course.instructor_name ? ` • Lecturer: ${data.course.instructor_name}` : ""}
              {(data.subLecturers || []).length > 0
                ? ` • Sub-Lecturers: ${data.subLecturers!.map((s) => s.full_name).join(", ")}`
                : ""}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {data.course.whatsapp_group_link && (
            <a
              href={data.course.whatsapp_group_link}
              target="_blank"
              rel="noreferrer"
            >
              <Button
                size="sm"
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Group
              </Button>
            </a>
          )}
          {data.eligibility.details.isFreeCourse ? (
            data.enrollment?.mentor_name ? (
              <Badge variant="cyan" className="inline-flex items-center gap-1.5">
                <UserCheck className="h-3.5 w-3.5" />
                Mentor: {data.enrollment.mentor_name}
              </Badge>
            ) : data.enrollment?.id ? (
              <div className="flex items-center gap-1.5">
                <Select
                  aria-label="Select Mentor"
                  value={chosenMentorId}
                  onChange={(e) => setChosenMentorId(e.target.value)}
                  className="h-8 w-44 text-xs"
                >
                  <option value="">Select Mentor...</option>
                  {(data.availableMentors || []).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.display_name}
                    </option>
                  ))}
                </Select>
                <Button
                  size="sm"
                  disabled={!chosenMentorId || savingMentor}
                  onClick={async () => {
                    if (!chosenMentorId || !data.enrollment?.id) return;
                    setSavingMentor(true);
                    try {
                      const res = await fetch("/api/student/actions", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          action: "select_mentor",
                          enrollmentId: data.enrollment.id,
                          mentorId: chosenMentorId,
                        }),
                      });
                      const json = await res.json();
                      if (!res.ok) {
                        toast({ type: "error", title: "Mentor Error", description: json.error });
                        return;
                      }
                      toast({ type: "success", title: "Mentor Selected", description: json.message });
                      await loadCourse();
                    } finally {
                      setSavingMentor(false);
                    }
                  }}
                >
                  {savingMentor ? "Saving..." : "Select Mentor"}
                </Button>
              </div>
            ) : (
              <Badge variant="warning">Mentor Not Selected</Badge>
            )
          ) : (
            <Badge variant="cyan">
              {data.eligibility.details.requiredExamPassPercent ?? 40}% Final Test Pass
            </Badge>
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              await fetch("/api/auth/logout", { method: "POST" });
              router.push("/login");
              router.refresh();
            }}
          >
            <LogOut className="h-3.5 w-3.5" /> Logout
          </Button>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Weekly 2-Module Sidebar */}
        <aside className="lg:col-span-3 space-y-3">
          <Card className="p-4 space-y-3">
            <div className="space-y-1.5 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                  Weekly Roadmap ({weekGroups.length} {weekGroups.length === 1 ? "Week" : "Weeks"})
                </p>
                <span className="text-[11px] font-bold text-blue-600 dark:text-blue-300">
                  {overallCompletionPct}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-500 transition-all"
                  style={{ width: `${Math.min(100, overallCompletionPct)}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-500">
                Opens sequentially week by week • Locks 14 days after opening
              </p>
            </div>

            <div className="space-y-2">
              {weekGroups.map((week) => {
                const isWeekExpanded = expandedWeek === week.weekNum;
                const weekContainsActive = week.modulesInWeek.some(({ idx }) => idx === activeModuleIdx);
                const ww = week.weekWindow;

                return (
                  <div
                    key={week.weekNum}
                    className={`rounded-xl border transition-colors ${
                      ww.isLocked
                        ? "border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 opacity-85"
                        : weekContainsActive
                        ? "border-blue-300 dark:border-blue-800 bg-blue-50/40 dark:bg-blue-950/20"
                        : "border-slate-200 dark:border-slate-800"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (ww.status === "upcoming") {
                          toast({
                            type: "info",
                            title: `Week ${week.weekNum} Locked`,
                            description: `Opens on ${new Date(ww.opensAt).toLocaleDateString()} (in ${ww.daysUntilOpen} days).`,
                          });
                          return;
                        }
                        setExpandedWeek((prev) =>
                          prev === week.weekNum ? -1 : week.weekNum
                        );
                        if (!weekContainsActive && week.modulesInWeek[0]) {
                          const firstEntry = week.modulesInWeek[0];
                          const firstLessons = data.lessons.filter(
                            (l) => l.module_id === firstEntry.module.id
                          );
                          const firstQuiz = data.examinations.find(
                            (e) => e.module_id === firstEntry.module.id && !e.is_final_exam
                          );
                          setActiveModuleIdx(firstEntry.idx);
                          setActiveSubmoduleIdx(0);
                          setPracticeResult(null);
                          setExamOutcome(null);
                          setExamFilter("all");
                          setSubTab(
                            firstQuiz && firstLessons.length === 0 ? "exam" : "learn"
                          );
                        }
                      }}
                      className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`h-7 min-w-9 px-1.5 rounded-full text-[10px] font-extrabold flex items-center justify-center shrink-0 border ${
                            ww.isLocked
                              ? "border-amber-400/50 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                              : week.isComplete
                                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                : week.percent > 0
                                  ? "border-cyan-500/40 bg-cyan-500/10 text-cyan-700 dark:text-cyan-300"
                                  : "border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                          }`}
                        >
                          {ww.isLocked ? <Lock className="h-3.5 w-3.5" /> : `${week.percent}%`}
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold truncate">
                            Week {week.weekNum}
                          </p>
                          <p className="text-[10px] text-slate-500 truncate">
                            {ww.status === "upcoming"
                              ? `Opens in ${ww.daysUntilOpen}d (${new Date(ww.opensAt).toLocaleDateString()})`
                              : ww.status === "expired"
                                ? "Locked (14d expired)"
                                : `${week.modulesInWeek.length} ${week.modulesInWeek.length === 1 ? "module" : "modules"} • ${ww.daysRemaining}d left`}
                          </p>
                        </div>
                      </div>
                      {ww.status === "upcoming" ? (
                        <Lock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      ) : isWeekExpanded ? (
                        <ChevronDown className="h-4 w-4 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                      )}
                    </button>

                    {isWeekExpanded && (
                      <div className="px-2.5 pb-2.5 space-y-1.5">
                        {week.modulesInWeek.map(({ module: m, idx }) => {
                          const mLessons = data.lessons.filter((l) => l.module_id === m.id);
                          const mDone = mLessons.filter((l) => completedLessonIds.has(l.id)).length;
                          const mQuiz = data.examinations.find(
                            (e) => e.module_id === m.id && !e.is_final_exam
                          );
                          const mQuizPassed = mQuiz
                            ? data.attempts.some((a) => a.exam_id === mQuiz.id && a.passed)
                            : false;
                          const mAssign = data.assignments.find((a) => a.module_id === m.id);
                          const mAssignDone = mAssign
                            ? data.submissions.some(
                                (s) => s.assignment_id === mAssign.id && s.status !== "rejected"
                              )
                            : false;
                          const isSelected = idx === activeModuleIdx && examFilter !== "final";
                          const modTotal = mLessons.length + (mQuiz ? 1 : 0);
                          const modDoneCount = mDone + (mQuizPassed ? 1 : 0);
                          const modPct = modTotal > 0 ? Math.round((modDoneCount / modTotal) * 100) : 0;

                          return (
                            <div key={m.id} className="space-y-1">
                              <button
                                onClick={() => {
                                  setExpandedWeek(week.weekNum);
                                  setActiveModuleIdx(idx);
                                  setActiveSubmoduleIdx(0);
                                  setExamFilter("all");
                                  setSubTab(mQuiz && mLessons.length === 0 ? "exam" : "learn");
                                  setPracticeResult(null);
                                  setExamOutcome(null);
                                }}
                                className={`w-full text-left rounded-xl px-2.5 py-2 text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                                  isSelected
                                    ? "border-2 border-blue-600 dark:border-blue-500 bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-200 shadow-sm"
                                    : "bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-800"
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className={`h-5 px-1.5 rounded-md text-[10px] font-bold flex items-center justify-center shrink-0 ${
                                      isSelected
                                        ? "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                                        : mQuiz && mLessons.length === 0
                                          ? "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                                          : "bg-blue-500/10 text-blue-700 dark:text-blue-300"
                                    }`}
                                  >
                                    M{m.module_order}
                                  </span>
                                  <span className="truncate">{m.title}</span>
                                </div>
                                <span className="text-[10px] opacity-85 shrink-0 font-bold">
                                  {modPct}%
                                </span>
                              </button>

                              {isSelected && (
                                <div className="pl-2.5 ml-2 border-l-2 border-blue-300 dark:border-blue-800 space-y-1 py-0.5">
                                  {mLessons.map((sub, sIdx) => {
                                    const subDone = completedLessonIds.has(sub.id);
                                    const isActiveSub = subTab === "learn" && sIdx === safeSubIdx;
                                    return (
                                      <button
                                        key={sub.id}
                                        onClick={() => {
                                          setActiveModuleIdx(idx);
                                          setActiveSubmoduleIdx(sIdx);
                                          setExamFilter("all");
                                          setSubTab("learn");
                                        }}
                                        className={`w-full text-left rounded-lg px-2 py-1.5 text-[11px] flex items-center justify-between gap-1.5 cursor-pointer ${
                                          isActiveSub
                                            ? "bg-cyan-50 dark:bg-cyan-950/50 text-cyan-800 dark:text-cyan-200 font-bold"
                                            : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                                        }`}
                                      >
                                        <span className="flex items-center gap-1.5 truncate">
                                          {sub.lesson_type === "video" ? (
                                            <Video className="h-3 w-3 shrink-0" />
                                          ) : sub.lesson_type === "file" ? (
                                            <Download className="h-3 w-3 shrink-0" />
                                          ) : (
                                            <FileText className="h-3 w-3 shrink-0" />
                                          )}
                                          <span className="truncate">{sub.title}</span>
                                        </span>
                                        {subDone && (
                                          <CheckCircle2 className="h-3 w-3 text-emerald-500 shrink-0" />
                                        )}
                                      </button>
                                    );
                                  })}

                                  {mQuiz && (
                                    <button
                                      onClick={() => {
                                        setExamFilter("all");
                                        setActiveModuleIdx(idx);
                                        setSubTab("exam");
                                      }}
                                      className={`w-full text-left rounded-lg px-2 py-1.5 text-[11px] flex items-center justify-between gap-1.5 cursor-pointer ${
                                        subTab === "exam"
                                          ? "bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 font-bold"
                                          : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                                      }`}
                                    >
                                      <span className="flex items-center gap-1.5 truncate">
                                        {isModuleSubmodulesComplete(m.id) ? (
                                          <Timer className="h-3 w-3 shrink-0" />
                                        ) : (
                                          <Lock className="h-3 w-3 shrink-0 text-amber-500" />
                                        )}
                                        <span>
                                          Topic Quiz (
                                          {(mQuiz.questions || []).filter((q) => q && q.id).length} Qs)
                                        </span>
                                      </span>
                                      {mQuizPassed && (
                                        <CheckCircle2 className="h-3 w-3 text-emerald-500 shrink-0" />
                                      )}
                                    </button>
                                  )}

                                  {mAssign && (
                                    <button
                                      onClick={() => {
                                        setActiveModuleIdx(idx);
                                        setSubTab("assignments");
                                      }}
                                      className={`w-full text-left rounded-lg px-2 py-1.5 text-[11px] flex items-center justify-between gap-1.5 cursor-pointer ${
                                        subTab === "assignments"
                                          ? "bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-200 font-bold"
                                          : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60"
                                      }`}
                                    >
                                      <span className="flex items-center gap-1.5 truncate">
                                        <FileText className="h-3 w-3 shrink-0" />
                                        <span>Module Assignment</span>
                                      </span>
                                      {mAssignDone && (
                                        <CheckCircle2 className="h-3 w-3 text-emerald-500 shrink-0" />
                                      )}
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {(finalCourseExams.length > 0 || finalAssignments.length > 0) && (
              <button
                onClick={() => {
                  if (finalCourseExams.length > 0) {
                    setExamFilter("final");
                    setSubTab("exam");
                  } else {
                    setSubTab("assignments");
                  }
                }}
                className={`w-full mt-2 text-left rounded-xl px-3 py-2.5 text-xs font-bold flex items-center justify-between gap-2 border cursor-pointer ${
                  (subTab === "exam" && examFilter === "final") || subTab === "assignments"
                    ? "border-cyan-500 bg-cyan-50 dark:bg-cyan-950/40 text-cyan-800 dark:text-cyan-200"
                    : "border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  {!allWeeksDone && finalCourseExams.length > 0 ? (
                    <Lock className="h-4 w-4 text-amber-500 shrink-0" />
                  ) : (
                    <Award className="h-4 w-4 text-cyan-500 shrink-0" />
                  )}
                  <span className="truncate">
                    Final Assessment{" "}
                    {finalCourseExams[0]?.questions?.length
                      ? `(${finalCourseExams[0].questions.filter((q) => q && q.id).length} Concepts)`
                      : "(20 Concepts)"}
                  </span>
                </span>
                {(finalCourseExams.length > 0
                  ? finalCourseExams.every((fe) =>
                      data.attempts.some((a) => a.exam_id === fe.id && a.passed)
                    )
                  : (data.eligibility.details.finalAssignmentsCompleted ?? 0) >=
                    (data.eligibility.details.totalFinalAssignments ?? 1)) && (
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                )}
              </button>
            )}
          </Card>

          <Card className="p-4 space-y-2 text-xs">
            <p className="font-bold">Completion Checklist</p>
            {data.eligibility.details.isFreeCourse && (
              <p className="font-semibold text-[#2F71E3]">
                Modules (80% Required): {data.eligibility.details.modulesCompleted ?? 0}/
                {data.eligibility.details.totalModules ?? 0} (Need{" "}
                {data.eligibility.details.requiredModules ?? 0})
              </p>
            )}
            <p>
              Submodules: {data.eligibility.details.lessonsCompleted}/
              {data.eligibility.details.totalLessons}
            </p>
            <p>
              Weekly Quizzes &amp; Final (&ge;75%): {data.eligibility.details.examsPassed}/
              {data.eligibility.details.totalExams}
            </p>
            <p>
              Module Assignments Written:{" "}
              {data.eligibility.details.moduleAssignmentsAttempted ?? 0}/
              {data.eligibility.details.totalModuleAssignments ?? 0}
            </p>
            <p className="text-[11px] text-slate-500">
              {data.eligibility.details.isFreeCourse
                ? "Complete 80% of course modules to unlock your verified Certificate."
                : "Complete all weeks & score 75% in the 20-concept Final Assessment to earn your Certificate."}
            </p>
          </Card>
        </aside>

        {/* Main Workspace */}
        <main className="lg:col-span-9 space-y-5">
          {/* Sub-navigation Tabs */}
          <div className="flex flex-wrap gap-2">
            {[
              { id: "learn", label: "Lectures & Materials", icon: <PlayCircle className="h-4 w-4" /> },
              ...((data.liveClasses || []).length > 0 || Number(data.course.fee_amount || 0) > 0
                ? [{ id: "live", label: `Live Classes & Recordings (${(data.liveClasses || []).length})`, icon: <Video className="h-4 w-4" /> }]
                : []),
              { id: "practice", label: "Practice Quiz (3 Qs)", icon: <HelpCircle className="h-4 w-4" /> },
              {
                id: "exam",
                label: `Course Test (${data.eligibility.details.requiredExamPassPercent ?? 75}%)`,
                icon: <Timer className="h-4 w-4" />,
              },
              { id: "assignments", label: "Assignments", icon: <FileText className="h-4 w-4" /> },
              { id: "forum", label: "Forum & Review", icon: <MessageSquare className="h-4 w-4" /> },
              { id: "certificate", label: "Certificate", icon: <Award className="h-4 w-4" /> },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setSubTab(t.id as typeof subTab)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                  subTab === t.id
                    ? "bg-slate-900 text-white dark:bg-cyan-500 dark:text-slate-950"
                    : "bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            ))}
          </div>

          {/* 1. SUBMODULES PLAYER (TEXT / VIDEO / FILE) */}
          {subTab === "learn" && activeMod && (
            <div className="space-y-5">
              <Card className="p-6 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge
                    variant="cyan"
                    className="bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800"
                  >
                    Module {activeMod.module_order}
                  </Badge>
                  <span className="text-xs text-slate-500">
                    {modLessons.filter((l) => completedLessonIds.has(l.id)).length} /{" "}
                    {modLessons.length} Submodules Completed
                  </span>
                </div>
                <h2 className="text-2xl font-extrabold">{activeMod.title}</h2>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  {activeMod.introduction || activeMod.description}
                </p>

                {modLessons.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-2">
                    {modLessons.map((sub, sIdx) => {
                      const done = completedLessonIds.has(sub.id);
                      const active = sIdx === safeSubIdx;
                      return (
                        <button
                          key={sub.id}
                          onClick={() => setActiveSubmoduleIdx(sIdx)}
                          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer border ${
                            active
                              ? "border-2 border-blue-600 bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-200"
                              : done
                                ? "border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300"
                                : "border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800"
                          }`}
                        >
                          {done && <CheckCircle2 className="h-3 w-3" />}
                          <span>
                            {activeMod.module_order}.{sIdx + 1} {sub.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </Card>

              {activeLesson ? (
                <Card className="p-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-4">
                    <div>
                      <Badge variant="cyan">
                        {activeLesson.lesson_type === "video"
                          ? "VIDEO SUBMODULE"
                          : activeLesson.lesson_type === "file"
                            ? "FILE RESOURCE"
                            : "TEXT TOPIC"}
                      </Badge>
                      <h3 className="text-xl font-extrabold mt-2">{activeLesson.title}</h3>
                    </div>
                    <span className="text-xs text-slate-500">
                      Submodule {safeSubIdx + 1} of {modLessons.length} &bull;{" "}
                      {activeLesson.duration_minutes} mins
                    </span>
                  </div>

                  {/* VIDEO SUBMODULE */}
                  {activeLesson.lesson_type === "video" && (
                    <div className="space-y-4">
                      {activeLesson.video_url &&
                        (isDirectVideoUrl(activeLesson.video_url) ? (
                          <video
                            key={activeLesson.id}
                            controls
                            preload="metadata"
                            src={activeLesson.video_url}
                            onEnded={() => completeSubmoduleAndAdvance(activeLesson.id)}
                            className="w-full rounded-xl bg-black max-h-96"
                          />
                        ) : (
                          <div className="space-y-2">
                            <video
                              key={activeLesson.id}
                              controls
                              preload="metadata"
                              src={activeLesson.video_url}
                              onEnded={() => completeSubmoduleAndAdvance(activeLesson.id)}
                              className="w-full rounded-xl bg-black max-h-80"
                            />
                            <a
                              href={activeLesson.video_url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-cyan-400 hover:underline"
                            >
                              <PlayCircle className="h-4 w-4" />
                              Open External Video Link
                            </a>
                          </div>
                        ))}
                      {activeLesson.text_content && (
                        <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 p-4 border border-slate-200 dark:border-slate-800">
                          <p className="text-xs font-bold uppercase text-slate-500 mb-1.5">
                            Video Description
                          </p>
                          <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                            {activeLesson.text_content}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* FILE SUBMODULE */}
                  {activeLesson.lesson_type === "file" && (
                    <div className="space-y-4">
                      {activeLesson.file_url && (
                        <div className="space-y-3">
                          {/\.pdf(\?.*)?$/i.test(activeLesson.file_url) && (
                            <iframe
                              src={activeLesson.file_url}
                              title={activeLesson.title}
                              className="w-full h-96 rounded-xl border border-slate-200 dark:border-slate-800 bg-white"
                            />
                          )}
                          <a
                            href={activeLesson.file_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-2 rounded-xl border border-cyan-300 dark:border-cyan-800 bg-cyan-50 dark:bg-cyan-950/30 px-4 py-2.5 text-sm font-semibold text-cyan-800 dark:text-cyan-200 hover:opacity-90"
                          >
                            <Download className="h-4 w-4" />
                            Open / Download File
                          </a>
                        </div>
                      )}
                      {activeLesson.text_content && (
                        <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 p-4 border border-slate-200 dark:border-slate-800">
                          <p className="text-xs font-bold uppercase text-slate-500 mb-1.5">
                            Topic Notes
                          </p>
                          <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                            {activeLesson.text_content}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {/* TEXT / READING SUBMODULE */}
                  {activeLesson.lesson_type !== "video" &&
                    activeLesson.lesson_type !== "file" && (
                      <div className="space-y-4">
                        {activeLesson.text_content && (
                          <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 p-5 border border-slate-200 dark:border-slate-800">
                            <p className="text-sm sm:text-base text-slate-800 dark:text-slate-200 whitespace-pre-line leading-relaxed">
                              {activeLesson.text_content}
                            </p>
                          </div>
                        )}
                        {activeLesson.practical_example && (
                          <pre className="rounded-xl bg-slate-900 text-cyan-300 p-4 text-xs overflow-x-auto font-mono">
                            {activeLesson.practical_example}
                          </pre>
                        )}
                      </div>
                    )}

                  {/* Bottom navigation button */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={safeSubIdx === 0 && activeModuleIdx === 0}
                      onClick={() => {
                        if (safeSubIdx > 0) {
                          setActiveSubmoduleIdx(safeSubIdx - 1);
                        } else if (activeModuleIdx > 0) {
                          setActiveModuleIdx(activeModuleIdx - 1);
                          setActiveSubmoduleIdx(0);
                        }
                      }}
                    >
                      <ArrowLeft className="h-4 w-4" /> Previous
                    </Button>

                    <Button
                      size="md"
                      disabled={activeWeekWindow.isLocked}
                      onClick={() => completeSubmoduleAndAdvance(activeLesson.id)}
                    >
                      {safeSubIdx + 1 < modLessons.length ? (
                        <>
                          {activeLesson.lesson_type === "video"
                            ? "Complete Video & Next Submodule"
                            : "Next Submodule"}
                          <ArrowRight className="h-4 w-4" />
                        </>
                      ) : modOwnExams.length > 0 ? (
                        <>
                          Complete Module &amp; Start 10-Q Quiz
                          <ArrowRight className="h-4 w-4" />
                        </>
                      ) : activeModuleIdx + 1 < data.modules.length ? (
                        <>
                          Complete &amp; Go to Next Module
                          <ArrowRight className="h-4 w-4" />
                        </>
                      ) : (
                        <>
                          Complete &amp; Go to Final Assignment
                          <ArrowRight className="h-4 w-4" />
                        </>
                      )}
                    </Button>
                  </div>
                </Card>
              ) : (
                <Card className="p-6 text-sm text-slate-500">
                  No submodules have been added to this module yet.
                </Card>
              )}

              {modMaterials.length > 0 && (
                <Card className="p-6 space-y-3">
                  <h3 className="font-bold flex items-center gap-2">
                    <BookOpen className="h-4 w-4 text-blue-600" />
                    Additional Study Materials
                  </h3>
                  {modMaterials.map((mat) => (
                    <a
                      key={mat.id}
                      href={mat.file_url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-sm hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    >
                      <span className="font-medium">{mat.title}</span>
                      <Download className="h-4 w-4 text-cyan-500" />
                    </a>
                  ))}
                </Card>
              )}
            </div>
          )}

          {/* 1B. PAID COURSE LIVE CLASSES, RECORDINGS & SHARED NOTES */}
          {subTab === "live" && (
            <div className="space-y-5">
              <Card className="p-5 space-y-2">
                <h2 className="text-xl font-extrabold flex items-center gap-2">
                  <Video className="h-5 w-5 text-[#2F71E3]" />
                  Live Sessions Schedule, Recorded Videos &amp; Shared Notes
                </h2>
                <p className="text-xs text-slate-500">
                  Lecturer: <strong>{data.course.instructor_name || "Assigned Faculty"}</strong>
                  {(data.subLecturers || []).length > 0 && (
                    <> • Sub-Lecturers: <strong>{data.subLecturers!.map((s) => s.full_name).join(", ")}</strong></>
                  )}
                </p>
              </Card>

              {(data.liveClasses || []).length === 0 ? (
                <Card className="p-6 text-sm text-slate-500">
                  No live classes have been scheduled yet. Your faculty will post live sessions, recordings, and notes here.
                </Card>
              ) : (
                (data.liveClasses || []).map((lc) => (
                  <Card key={lc.id} className="p-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant={
                              lc.status === "completed"
                                ? "success"
                                : lc.status === "live"
                                ? "purple"
                                : "cyan"
                            }
                          >
                            {lc.status.toUpperCase()}
                          </Badge>
                          <span className="text-xs text-slate-500 flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" />
                            {new Date(lc.scheduled_at).toLocaleString()} ({lc.duration_minutes} mins)
                          </span>
                        </div>
                        <h3 className="font-bold text-base mt-1">{lc.title}</h3>
                        <p className="text-xs text-slate-500">
                          Lecturer: <strong>{lc.lecturer_name || data.course.instructor_name || "Faculty"}</strong>
                        </p>
                        {lc.description && (
                          <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{lc.description}</p>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {lc.meeting_link && lc.status !== "completed" && (
                          <a href={lc.meeting_link} target="_blank" rel="noreferrer">
                            <Button size="sm">Join Live Class</Button>
                          </a>
                        )}
                        {lc.notes_url && (
                          <a href={lc.notes_url} target="_blank" rel="noreferrer">
                            <Button size="sm" variant="outline">
                              <Download className="h-3.5 w-3.5" /> {lc.notes_title || "Download Class Notes"}
                            </Button>
                          </a>
                        )}
                      </div>
                    </div>

                    {lc.recorded_video_url && (
                      <div className="space-y-2">
                        <p className="text-xs font-bold text-emerald-600">Recorded Live Session Video</p>
                        {isDirectVideoUrl(lc.recorded_video_url) ? (
                          <video
                            controls
                            preload="metadata"
                            src={lc.recorded_video_url}
                            className="w-full rounded-xl bg-black max-h-96"
                          />
                        ) : (
                          <a
                            href={lc.recorded_video_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2F71E3] hover:underline"
                          >
                            <PlayCircle className="h-4 w-4" /> Watch Recorded Session Video
                          </a>
                        )}
                      </div>
                    )}
                  </Card>
                ))
              )}

              {data.materials.length > 0 && (
                <Card className="p-5 space-y-3">
                  <h3 className="font-bold text-base">Shared Course Notes &amp; Study Files</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {data.materials.map((mat) => (
                      <a
                        key={mat.id}
                        href={mat.file_url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/60"
                      >
                        <span className="font-semibold">{mat.title}</span>
                        <Download className="h-4 w-4 text-cyan-500" />
                      </a>
                    ))}
                  </div>
                </Card>
              )}
            </div>
          )}

          {/* 2. PRACTICE QUIZ (3 Qs: Easy, Medium, Hard) */}
          {subTab === "practice" && (
            <Card className="p-6 space-y-5">
              <div>
                <Badge variant="cyan">Ungraded Self-Check</Badge>
                <h2 className="text-xl font-extrabold mt-1">
                  {activeMod?.title} Practice Quiz (Easy • Medium • Hard)
                </h2>
                <p className="text-xs text-slate-500">
                  Practice quizzes provide instant explanations and do not affect your final grade.
                </p>
              </div>
              {modPractice.length === 0 ? (
                <p className="text-sm text-slate-500">No practice questions configured for this module.</p>
              ) : (
                <div className="space-y-4">
                  {modPractice.map((q, idx) => {
                    const feedback = practiceResult?.results.find(
                      (r) => r.questionId === q.question_id
                    );
                    return (
                      <div
                        key={q.question_id}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-sm">
                            Q{idx + 1}. {q.question_text}
                          </span>
                          <Badge
                            variant={
                              q.difficulty === "easy"
                                ? "success"
                                : q.difficulty === "medium"
                                ? "warning"
                                : "danger"
                            }
                          >
                            {q.difficulty.toUpperCase()}
                          </Badge>
                        </div>
                        <div className="space-y-2">
                          {q.options.map((opt, oIdx) => (
                            <label
                              key={opt}
                              className="flex items-center gap-2.5 text-sm cursor-pointer"
                            >
                              <input
                                type="radio"
                                name={`pq-${q.question_id}`}
                                checked={practiceAnswers[q.question_id] === oIdx}
                                onChange={() =>
                                  setPracticeAnswers({
                                    ...practiceAnswers,
                                    [q.question_id]: oIdx,
                                  })
                                }
                              />
                              <span>{opt}</span>
                            </label>
                          ))}
                        </div>
                        {feedback && (
                          <div
                            className={`rounded-lg p-3 text-xs ${
                              feedback.isCorrect
                                ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200"
                                : "bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200"
                            }`}
                          >
                            <p className="font-bold">
                              {feedback.isCorrect ? "Correct!" : "Incorrect."}
                            </p>
                            <p className="mt-1">{feedback.explanation}</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  <Button
                    onClick={async () => {
                      const quizId = modPractice[0]?.quiz_id;
                      const res = await fetch("/api/student/quizzes/practice", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                          practiceQuizId: quizId,
                          answers: practiceAnswers,
                        }),
                      });
                      const json = await res.json();
                      setPracticeResult(json);
                    }}
                  >
                    Check Answers & View Explanations
                  </Button>
                </div>
              )}
            </Card>
          )}

          {/* 3. MAIN MODULE EXAM & CAMERA VERIFICATION */}
          {subTab === "exam" && (
            <div className="space-y-5">
              {!examStarted ? (
                <>
                  {examOutcome && (
                    <Card className="p-6 border-cyan-400 space-y-4">
                      <div className="space-y-2">
                        <Badge variant={examOutcome.passed ? "success" : "danger"}>
                          {examOutcome.passed ? "EXAM PASSED" : "BELOW 75% PASS BAR"}
                        </Badge>
                        <h3 className="text-xl font-extrabold">
                          Score: {examOutcome.scorePercent}% ({examOutcome.correctCount}/{examOutcome.totalQuestions})
                        </h3>
                        <p className="text-xs text-slate-500">
                          Mandatory Passing Score: {examOutcome.passBar}%.{" "}
                          {examOutcome.passed
                            ? "Great job! Your score is recorded."
                            : "Review the breakdown below and retake the quiz."}
                        </p>
                      </div>

                      {examOutcome.results && examOutcome.results.length > 0 && (
                        <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800 max-h-96 overflow-y-auto">
                          {examOutcome.results.map((r, idx) => (
                            <div
                              key={r.questionId}
                              className={`rounded-lg p-3 text-xs border ${
                                r.isCorrect
                                  ? "border-emerald-200 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/20"
                                  : "border-rose-200 dark:border-rose-800 bg-rose-50/60 dark:bg-rose-950/20"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2 font-bold">
                                <span>
                                  {idx + 1}. {r.questionText || `Question ${idx + 1}`}
                                </span>
                                <span
                                  className={
                                    r.isCorrect ? "text-emerald-600" : "text-rose-600"
                                  }
                                >
                                  {r.isCorrect ? "Correct" : "Incorrect"}
                                </span>
                              </div>
                              {!r.isCorrect && r.selectedText && (
                                <p className="mt-1 text-slate-600 dark:text-slate-400">
                                  Your answer: <strong>{r.selectedText}</strong>
                                </p>
                              )}
                              {!r.isCorrect && r.correctText && (
                                <p className="mt-0.5 text-emerald-700 dark:text-emerald-300">
                                  Correct answer: <strong>{r.correctText}</strong>
                                </p>
                              )}
                              {!r.isCorrect && r.referenceAnswer && (
                                <p className="mt-0.5 text-slate-600 dark:text-slate-300">
                                  Expected key points: {r.referenceAnswer}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </Card>
                  )}

                  {modExams.map((ex) => {
                    const validQs = (ex.questions || []).filter((q) => q && q.id);
                    const myAttempts = data.attempts.filter((a) => a.exam_id === ex.id);
                    const passed = myAttempts.some((a) => a.passed);

                    const exModIdx = ex.module_id
                      ? data.modules.findIndex((m) => m.id === ex.module_id)
                      : -1;
                    const exMod = exModIdx >= 0 ? data.modules[exModIdx] : null;
                    const exWeekNum = exMod && exModIdx >= 0 ? getModuleWeekNumber(exMod, exModIdx) : null;
                    const weekTopics = ex.is_final_exam
                      ? data.modules
                          .filter((m) => {
                            const hasLessons = data.lessons.some((l) => l.module_id === m.id);
                            return hasLessons || m.module_order % 2 === 1;
                          })
                          .map((m, idx) => `Week ${getModuleWeekNumber(m, idx)}: ${m.title}`)
                      : data.modules
                          .map((m, idx) => ({ m, idx }))
                          .filter(({ m, idx }) => getModuleWeekNumber(m, idx) === exWeekNum)
                          .flatMap(({ m }) => {
                            const ls = data.lessons
                              .filter((l) => l.module_id === m.id)
                              .map((l) => l.title);
                            const objs = Array.isArray(m.learning_objectives)
                              ? m.learning_objectives
                              : [];
                            return [m.title, ...ls, ...objs];
                          })
                          .filter((v, i, arr) => v && arr.indexOf(v) === i)
                          .slice(0, 10);

                    const weekLessonsDone = exWeekNum
                      ? data.modules
                          .map((m, idx) => ({ m, idx }))
                          .filter(({ m, idx }) => getModuleWeekNumber(m, idx) === exWeekNum)
                          .every(({ m }) => isModuleSubmodulesComplete(m.id))
                      : true;

                    const prereqSubmodulesDone = ex.is_final_exam
                      ? allWeeksDone
                      : weekLessonsDone && (!ex.module_id || isModuleSubmodulesComplete(ex.module_id));

                    const exModWeekWin =
                      !ex.is_final_exam && exMod
                        ? getModuleWeekWindowStatus({
                            enrolledAt: data.enrollment?.enrolled_at,
                            weekNumber: getModuleWeekNumber(exMod, exModIdx),
                          })
                        : null;
                    const weekWindowLocked = Boolean(exModWeekWin?.isLocked);

                    return (
                      <div key={ex.id} className="space-y-4">
                        <Card className="p-6 space-y-4">
                          {weekWindowLocked && exModWeekWin && (
                            <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
                              <Lock className="h-4 w-4 shrink-0" />
                              <span>
                                {exModWeekWin.status === "upcoming"
                                  ? `Week ${exModWeekWin.weekNumber} opens on ${new Date(exModWeekWin.opensAt).toLocaleDateString()}.`
                                  : `Week ${exModWeekWin.weekNumber} locked 14 days after opening (${new Date(exModWeekWin.closesAt).toLocaleDateString()}).`}
                              </span>
                            </div>
                          )}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <Badge
                                variant="cyan"
                                className={
                                  ex.is_final_exam || ex.camera_required
                                    ? "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800"
                                    : undefined
                                }
                              >
                                {ex.is_final_exam
                                  ? `Final Course Assessment (${validQs.length} Concepts • ${Math.round(Number(ex.pass_percentage || 40))}% to Pass)`
                                  : `Week ${exWeekNum ?? Math.ceil((exMod?.module_order ?? 2) / 2)} Topic Quiz`}
                              </Badge>
                              <h3 className="text-xl font-bold mt-1">{ex.title}</h3>
                              <p className="text-xs text-slate-500 mt-1">
                                {validQs.length} questions • {ex.duration_minutes} min timer •{" "}
                                <strong>{Math.round(Number(ex.pass_percentage || 40))}% marks required to pass</strong> • Attempts:{" "}
                                {myAttempts.length}/{ex.max_attempts}
                                {ex.scheduled_at
                                  ? ` • Test Date: ${new Date(ex.scheduled_at).toLocaleDateString()}`
                                  : ""}
                              </p>
                            </div>
                            {passed && <Badge variant="success">PASSED</Badge>}
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 text-xs">
                            <div className="space-y-2">
                              <p className="font-bold text-slate-800 dark:text-slate-100">
                                {ex.is_final_exam
                                  ? "Topics Covered Across All Weeks:"
                                  : "Topics Covered:"}
                              </p>
                              <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                                {(weekTopics.length > 0
                                  ? weekTopics
                                  : [ex.title, data.course.title]
                                ).map((topic, tIdx) => (
                                  <li key={tIdx}>{topic}</li>
                                ))}
                              </ul>
                            </div>
                            <div className="space-y-2">
                              <p className="font-bold text-slate-800 dark:text-slate-100">
                                Tips for Success:
                              </p>
                              <ul className="list-disc pl-4 space-y-1 text-slate-600 dark:text-slate-300">
                                <li>
                                  <strong>Read Carefully:</strong> Pay close attention to the wording of each question and its options.
                                </li>
                                <li>
                                  <strong>Review Week Content:</strong> Revisit your weekly topic lessons if you need a refresher before starting.
                                </li>
                                <li>
                                  <strong>Understand Concepts:</strong> Focus on applying the core principles from the modules rather than guessing.
                                </li>
                                <li>
                                  <strong>Manage Your Time:</strong> Allocate your time evenly across all {validQs.length} questions.
                                </li>
                              </ul>
                            </div>
                          </div>

                          {!prereqSubmodulesDone && (
                            <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
                              <Lock className="h-4 w-4 shrink-0" />
                              <span>
                                {ex.is_final_exam
                                  ? "Complete all weekly topic modules and pass all weekly quizzes first to unlock this 20-concept Final Assessment."
                                  : `Complete all submodules in Week ${exWeekNum ?? ""} first to unlock this topic quiz.`}
                              </span>
                            </div>
                          )}

                          {ex.camera_required && (
                            <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/30 p-4 space-y-3 text-xs">
                              <p className="font-bold flex items-center gap-1.5 text-sm">
                                <Camera className="h-4 w-4 text-blue-600" />
                                Consent-Based Camera Identity Verification
                              </p>
                              <p className="text-slate-600 dark:text-slate-300">
                                <strong>Privacy & Data Retention:</strong> Grindit Up never secretly records students or stores continuous video. Only one initial verification image (if Camera Mode is chosen) and focus interruption timestamps are stored for optional Admin review. Camera verification is never used as automatic proof of cheating.
                              </p>
                              <div className="flex flex-wrap gap-3">
                                <label className="flex items-center gap-1.5 font-semibold">
                                  <input
                                    type="radio"
                                    checked={verificationMethod === "camera"}
                                    onChange={() => setVerificationMethod("camera")}
                                  />
                                  Camera Verification
                                </label>
                                <label className="flex items-center gap-1.5 font-semibold">
                                  <input
                                    type="radio"
                                    checked={verificationMethod === "alternative_proctor_code"}
                                    onChange={() => setVerificationMethod("alternative_proctor_code")}
                                  />
                                  Alternative Method (Proctor / Mentor Code)
                                </label>
                              </div>

                              {verificationMethod === "camera" ? (
                                <div className="space-y-2">
                                  <div className="flex flex-wrap gap-2">
                                    <Button type="button" size="sm" variant="outline" onClick={startCameraPreview}>
                                      Enable Camera Preview
                                    </Button>
                                    {cameraActive && (
                                      <Button type="button" size="sm" variant="cyan" onClick={captureSnapshot}>
                                        Capture Verification Photo
                                      </Button>
                                    )}
                                  </div>
                                  <div className="flex gap-3 items-center">
                                    <video
                                      ref={videoRef}
                                      autoPlay
                                      muted
                                      playsInline
                                      className={`h-28 w-40 rounded-xl bg-black object-cover ${cameraActive ? "block" : "hidden"}`}
                                    />
                                    {snapshotUrl && (
                                      <img
                                        src={snapshotUrl}
                                        alt="Initial verification snapshot"
                                        className="h-28 w-40 rounded-xl object-cover border-2 border-emerald-500"
                                      />
                                    )}
                                  </div>
                                </div>
                              ) : (
                                <Input
                                  placeholder="Enter Proctor Verification Code (e.g. PROCTOR-2026)"
                                  value={proctorCode}
                                  onChange={(e) => setProctorCode(e.target.value)}
                                />
                              )}

                              <label className="flex items-center gap-2 font-semibold">
                                <input
                                  type="checkbox"
                                  checked={cameraConsent}
                                  onChange={(e) => setCameraConsent(e.target.checked)}
                                />
                                I explicitly consent to this assessment verification process and privacy policy.
                              </label>
                            </div>
                          )}

                          {(() => {
                            const scheduledLocked =
                              Boolean(ex.scheduled_at) &&
                              Date.now() < new Date(ex.scheduled_at!).getTime();
                            const canStartExam =
                              (!data.eligibility.details.isPaidLiveCourse
                                ? prereqSubmodulesDone
                                : true) &&
                              !weekWindowLocked &&
                              !scheduledLocked &&
                              validQs.length > 0;
                            return (
                              <div className="rounded-xl border border-blue-200 dark:border-blue-800/70 bg-gradient-to-br from-blue-50/60 to-cyan-50/40 dark:from-blue-950/30 dark:to-cyan-950/20 p-5 text-center space-y-2.5">
                                <p className="text-base font-extrabold">Ready to Start the Assessment?</p>
                                <p className="text-xs text-slate-600 dark:text-slate-300">
                                  Once you start, you have <strong>{ex.duration_minutes} minutes</strong> to complete {validQs.length} questions ({Math.round(Number(ex.pass_percentage || 40))}% passing score).
                                  {scheduledLocked && ex.scheduled_at && (
                                    <span className="block mt-1 font-bold text-amber-600">
                                      Unlocks on scheduled test date: {new Date(ex.scheduled_at).toLocaleDateString()}
                                    </span>
                                  )}
                                </p>
                                <Button
                                  disabled={!canStartExam}
                                  onClick={() => beginExam(ex)}
                                  className="bg-blue-600 hover:bg-blue-700 text-white border-blue-600"
                                >
                                  {scheduledLocked
                                    ? `Scheduled for ${new Date(ex.scheduled_at!).toLocaleDateString()}`
                                    : myAttempts.length > 0
                                      ? ex.is_final_exam
                                        ? "Retake Final Assessment"
                                        : "Start Retake Quiz"
                                      : ex.is_final_exam
                                        ? "Start Final Assessment"
                                        : "Start Quiz"}
                                </Button>
                              </div>
                            );
                          })()}

                          {myAttempts.length > 0 && (
                            <div className="pt-2 space-y-1 text-xs">
                              <p className="font-bold text-slate-500">Attempt History</p>
                              {myAttempts.map((a) => (
                                <div key={a.id} className="flex justify-between rounded-lg bg-slate-50 dark:bg-slate-800/50 px-3 py-1.5">
                                  <span>Attempt #{a.attempt_number}</span>
                                  <span className="font-bold">
                                    {a.score_percent}% — {a.passed ? "PASSED" : "FAILED"}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </Card>
                      </div>
                    );
                  })}
                </>
              ) : (
                <Card className="p-6 space-y-5">
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
                    <div>
                      <Badge
                        variant="cyan"
                        className="bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800"
                      >
                        Live Evaluated Exam
                      </Badge>
                      <h3 className="text-lg font-bold mt-1">Randomized Examination</h3>
                    </div>
                    <div className="flex items-center gap-4 text-sm font-mono font-bold">
                      <span className="text-xs text-slate-500">Interruptions: {interruptions}</span>
                      <span className="inline-flex items-center gap-1 text-cyan-600 dark:text-cyan-400">
                        <Clock className="h-4 w-4" />
                        {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, "0")}
                      </span>
                    </div>
                  </div>

                  {shuffledQuestions.map((q, idx) => (
                    <div key={q.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-bold text-sm">
                          {idx + 1}. {q.question_text}
                        </p>
                        <Badge
                          variant={
                            q.question_type === "text" ? "warning" : "cyan"
                          }
                          className={
                            q.question_type === "programming"
                              ? "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800"
                              : undefined
                          }
                        >
                          {q.question_type === "programming"
                            ? `CODE (${(q.programming_language || "JS").toUpperCase()})`
                            : q.question_type === "text"
                              ? "TEXT ANSWER"
                              : "QUIZ"}
                        </Badge>
                      </div>

                      {q.question_type === "programming" ? (
                        <Textarea
                          rows={7}
                          value={String(examAnswers[q.id] ?? "")}
                          onChange={(e) =>
                            setExamAnswers({ ...examAnswers, [q.id]: e.target.value })
                          }
                          placeholder={`Write your ${q.programming_language || "code"} solution here...`}
                          className="font-mono text-xs bg-slate-950 text-cyan-300 border-slate-700"
                        />
                      ) : q.question_type === "text" ? (
                        <Textarea
                          rows={4}
                          value={String(examAnswers[q.id] ?? "")}
                          onChange={(e) =>
                            setExamAnswers({ ...examAnswers, [q.id]: e.target.value })
                          }
                          placeholder="Write your clear, complete answer here..."
                        />
                      ) : (
                        q.shuffledOptions.map((opt) => (
                          <label key={opt.origIndex} className="flex items-center gap-2 text-sm cursor-pointer">
                            <input
                              type="radio"
                              name={`ex-${q.id}`}
                              checked={examAnswers[q.id] === opt.origIndex}
                              onChange={() => setExamAnswers({ ...examAnswers, [q.id]: opt.origIndex })}
                            />
                            <span>{opt.text}</span>
                          </label>
                        ))
                      )}
                    </div>
                  ))}

                  <Button size="lg" onClick={submitExam}>
                    Submit Examination for Grading
                  </Button>
                </Card>
              )}
            </div>
          )}

          {/* 4. WRITTEN MODULE ASSIGNMENTS (NO 80% MARKS RULE) */}
          {subTab === "assignments" && (
            <div className="space-y-5">
              {moduleAssignments.length > 0 && (
                <Card className="p-4 border-blue-200 dark:border-blue-800 bg-blue-50/50 dark:bg-blue-950/20 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span>
                    <strong>Module Written Practice:</strong> Write your summary or solution after
                    completing each module. No 80% minimum marks required on module assignments.
                  </span>
                  <Badge
                    variant="cyan"
                    className="bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800"
                  >
                    {data.eligibility.details.moduleAssignmentsAttempted ?? 0} /{" "}
                    {moduleAssignments.length} Written
                  </Badge>
                </Card>
              )}

              {data.assignments
                .filter((a) => !activeMod || a.module_id === activeMod.id || a.module_id === null)
                .map((a) => {
                const sub = data.submissions.find((s) => s.assignment_id === a.id);
                const isFinal = a.module_id === null;
                const aMod = a.module_id ? data.modules.find((m) => m.id === a.module_id) : null;
                const aWeekWin = aMod
                  ? getModuleWeekWindowStatus({
                      enrolledAt: data.enrollment?.enrolled_at,
                      weekNumber: resolveModuleWeekNumber(aMod.week_number, aMod.module_order),
                    })
                  : null;
                const assignmentLocked = Boolean(aWeekWin?.isLocked);
                return (
                  <Card
                    key={a.id}
                    className={`p-6 space-y-3 ${
                      isFinal
                        ? "border-2 border-cyan-400 dark:border-cyan-700"
                        : ""
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <Badge variant={isFinal ? "cyan" : "default"} className="mb-1">
                          {isFinal
                            ? "FINAL COURSE ASSIGNMENT"
                            : `${aMod?.title || activeMod?.title || "MODULE"} WRITTEN ASSIGNMENT`}
                        </Badge>
                        <h3 className="font-bold text-lg">{a.title}</h3>
                      </div>
                      <Badge
                        variant={
                          sub?.status === "approved"
                            ? "success"
                            : sub?.status === "rejected" || sub?.status === "resubmission_required"
                            ? "danger"
                            : assignmentLocked
                            ? "danger"
                            : "warning"
                        }
                      >
                        {assignmentLocked && !sub
                          ? "LOCKED"
                          : (sub?.status || "pending").replace("_", " ").toUpperCase()}
                      </Badge>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400">{a.description}</p>
                    {assignmentLocked && aWeekWin && (
                      <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 p-3 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
                        <Lock className="h-4 w-4 shrink-0" />
                        <span>
                          {aWeekWin.status === "upcoming"
                            ? `Week ${aWeekWin.weekNumber} has not opened yet (opens ${new Date(aWeekWin.opensAt).toLocaleDateString()}).`
                            : `Assignment locked: Week ${aWeekWin.weekNumber} modules locked 14 days after opening (${new Date(aWeekWin.closesAt).toLocaleDateString()}).`}
                        </span>
                      </div>
                    )}
                    {sub?.feedback && (
                      <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 text-xs">
                        <strong>Mentor Feedback:</strong> {sub.feedback} {sub.score !== null ? `(Score: ${sub.score}/${a.max_score})` : ""}
                      </div>
                    )}
                    <Textarea
                      placeholder="Write your solution summary or approach..."
                      disabled={assignmentLocked}
                      value={assignText[a.id] ?? sub?.submission_text ?? ""}
                      onChange={(e) => setAssignText({ ...assignText, [a.id]: e.target.value })}
                    />
                    <Input
                      placeholder="GitHub / PDF / Document URL"
                      disabled={assignmentLocked}
                      value={assignUrl[a.id] ?? sub?.file_url ?? ""}
                      onChange={(e) => setAssignUrl({ ...assignUrl, [a.id]: e.target.value })}
                    />
                    <Button
                      size="sm"
                      disabled={assignmentLocked}
                      onClick={async () => {
                        const res = await fetch("/api/student/actions", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            action: "submit_assignment",
                            assignmentId: a.id,
                            courseId: data.course.id,
                            submissionText: assignText[a.id] ?? sub?.submission_text ?? "",
                            fileUrl: assignUrl[a.id] ?? sub?.file_url ?? "",
                          }),
                        });
                        const resJson = await res.json().catch(() => ({}));
                        if (!res.ok) {
                          toast({
                            type: "error",
                            title: "Submission Blocked",
                            description: resJson.error || "Assignment submission failed",
                          });
                          return;
                        }
                        toast({ type: "success", title: "Assignment Submitted" });
                        await loadCourse();
                      }}
                    >
                      {assignmentLocked
                        ? "Locked After 14 Days"
                        : sub
                          ? "Resubmit Assignment"
                          : "Submit Assignment"}
                    </Button>
                  </Card>
                );
              })}
            </div>
          )}

          {/* 5. FORUM & COURSE REVIEW */}
          {subTab === "forum" && (
            <div className="space-y-6">
              <Card className="p-6 space-y-3">
                <h3 className="font-bold text-lg">Ask a Course Question</h3>
                <Input
                  placeholder="Question title"
                  value={forumTitle}
                  onChange={(e) => setForumTitle(e.target.value)}
                />
                <Textarea
                  placeholder="Describe your doubt..."
                  value={forumContent}
                  onChange={(e) => setForumContent(e.target.value)}
                />
                <Button
                  size="sm"
                  onClick={async () => {
                    await fetch("/api/student/actions", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        action: "create_forum_thread",
                        courseId: data.course.id,
                        title: forumTitle,
                        content: forumContent,
                      }),
                    });
                    setForumTitle("");
                    setForumContent("");
                    toast({ type: "success", title: "Posted to Forum" });
                    await loadCourse();
                  }}
                >
                  Post Question
                </Button>
              </Card>

              {data.forumThreads.map((th) => {
                const replies = data.forumReplies.filter((r) => r.thread_id === th.id);
                return (
                  <Card key={th.id} className="p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-bold">{th.title}</h4>
                      <Badge>{th.author_role}</Badge>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-400">{th.content}</p>
                    <div className="space-y-2 pl-4 border-l-2 border-blue-300 dark:border-blue-800">
                      {replies.map((r) => (
                        <div key={r.id} className="text-xs">
                          <strong>{r.author_name} ({r.author_role}):</strong> {r.content}
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <Input
                        placeholder="Write a reply..."
                        value={replyContent[th.id] || ""}
                        onChange={(e) => setReplyContent({ ...replyContent, [th.id]: e.target.value })}
                      />
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={async () => {
                          await fetch("/api/student/actions", {
                            method: "POST",
                            headers: { "Content-Type": "application/json" },
                            body: JSON.stringify({
                              action: "reply_forum",
                              threadId: th.id,
                              content: replyContent[th.id],
                            }),
                          });
                          setReplyContent({ ...replyContent, [th.id]: "" });
                          await loadCourse();
                        }}
                      >
                        Reply
                      </Button>
                    </div>
                  </Card>
                );
              })}

              <Card className="p-6 space-y-3">
                <h3 className="font-bold text-lg flex items-center gap-2">
                  <Star className="h-5 w-5 text-amber-400" />
                  Rate & Review This Course
                </h3>
                <Input
                  placeholder="Review headline"
                  value={reviewForm.title}
                  onChange={(e) => setReviewForm({ ...reviewForm, title: e.target.value })}
                />
                <Textarea
                  placeholder="Share your learning experience..."
                  value={reviewForm.comment}
                  onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                />
                <Button
                  size="sm"
                  onClick={async () => {
                    await fetch("/api/student/actions", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        action: "submit_review",
                        courseId: data.course.id,
                        ...reviewForm,
                      }),
                    });
                    toast({ type: "success", title: "Review Submitted" });
                  }}
                >
                  Submit Course Review
                </Button>
              </Card>
            </div>
          )}

          {/* 6. CERTIFICATE ELIGIBILITY & PDF */}
          {subTab === "certificate" && (
            <Card className="p-6 space-y-5">
              <div className="flex items-center gap-3">
                <ShieldCheck className="h-8 w-8 text-cyan-500" />
                <div>
                  <h2 className="text-xl font-extrabold">Digital Certificate & QR Verification</h2>
                  <p className="text-xs text-slate-500">
                    Automatically generated as PDF with QR verification and emailed to your Gmail once all requirements pass.
                  </p>
                </div>
              </div>

              {data.certificate ? (
                <div className="rounded-2xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/30 p-5 space-y-3">
                  <Badge variant="success">{data.certificate.status.toUpperCase()}</Badge>
                  <p className="font-mono font-bold text-lg">{data.certificate.certificate_code}</p>
                  <div className="flex flex-wrap gap-3">
                    <a href={`/api/certificates/${data.certificate.certificate_code}/pdf`}>
                      <Button variant="primary">
                        <Download className="h-4 w-4" /> Download Verified PDF
                      </Button>
                    </a>
                    <a href={`/verify/${data.certificate.certificate_code}`} target="_blank" rel="noreferrer">
                      <Button variant="outline">Open Public QR Verification Page</Button>
                    </a>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-sm font-semibold">
                    {data.eligibility.eligible
                      ? "All requirements met! Click below to generate your PDF certificate."
                      : "Complete the remaining items below to unlock your certificate:"}
                  </p>
                  {data.eligibility.reasons.map((r) => (
                    <div key={r} className="rounded-xl bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-200">
                      • {r}
                    </div>
                  ))}
                  {data.eligibility.eligible && (
                    <Button
                      onClick={async () => {
                        const res = await fetch("/api/student/actions", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            action: "claim_certificate",
                            courseId: data.course.id,
                          }),
                        });
                        const json = await res.json();
                        if (res.ok) {
                          toast({ type: "success", title: "Certificate Issued!", description: json.certificate.certificate_code });
                          await loadCourse();
                        }
                      }}
                    >
                      Generate & Email My Certificate
                    </Button>
                  )}
                </div>
              )}
            </Card>
          )}
        </main>
      </div>
    </div>
  );
}
