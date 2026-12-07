"use client";

import React, { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  ClipboardList,
  FileText,
  HelpCircle,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Video,
} from "lucide-react";
import { Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { uploadMediaAsset } from "@/lib/uploads/client-media";
import { useToast } from "@/components/ui/toast";

export interface CurriculumSubmodule {
  id?: string;
  title: string;
  lessonType: "reading" | "video" | "file";
  textContent: string;
  videoUrl: string;
  fileUrl: string;
  durationMinutes: number;
}

export interface CurriculumQuizQuestion {
  id?: string;
  questionType?: "quiz" | "text" | "programming";
  questionText: string;
  options: [string, string, string, string];
  correctOptionIndex: number;
  programmingLanguage?: string;
  starterCode?: string;
  expectedKeywords?: string[];
  referenceAnswer?: string;
  explanation: string;
  difficulty: "easy" | "medium" | "hard";
}

export interface CurriculumModule {
  id?: string;
  weekNumber?: number;
  title: string;
  description: string;
  durationMinutes: number;
  submodules: CurriculumSubmodule[];
  quiz: {
    id?: string;
    title: string;
    description: string;
    passPercentage: number;
    durationMinutes: number;
    questions: CurriculumQuizQuestion[];
  };
  assignmentEnabled: boolean;
  assignment: {
    id?: string;
    title: string;
    description: string;
    attachmentUrl: string;
    maxScore: number;
  };
}

export interface CurriculumState {
  moduleCount: number;
  modules: CurriculumModule[];
  finalAssessmentEnabled: boolean;
  finalAssessment: {
    id?: string;
    title: string;
    description: string;
    passPercentage: number;
    durationMinutes: number;
    presetMode: "quiz" | "text" | "programming" | "mixed";
    questions: CurriculumQuizQuestion[];
  };
  finalAssignmentEnabled: boolean;
  finalAssignment: {
    id?: string;
    title: string;
    description: string;
    attachmentUrl: string;
    maxScore: number;
  };
}

export function makeDefaultQuizQuestions(moduleTitle: string): CurriculumQuizQuestion[] {
  return Array.from({ length: 10 }, (_, idx) => ({
    questionType: "quiz",
    questionText: `${moduleTitle} — Question ${idx + 1}: Which approach demonstrates the recommended standard covered in this module?`,
    options: [
      `Apply the structured workflow from ${moduleTitle}`,
      "Bypass testing and skip documentation",
      "Store unencrypted credentials in frontend code",
      "Ignore input validation and edge cases",
    ],
    correctOptionIndex: 0,
    expectedKeywords: [],
    explanation: `Following the core methodology in ${moduleTitle} yields maintainable, production-safe outcomes.`,
    difficulty: idx < 4 ? "easy" : idx < 8 ? "medium" : "hard",
  }));
}

export function makeDefaultFinalQuestions(
  courseTitle: string,
  count = 20,
  mode: "quiz" | "text" | "programming" | "mixed" = "quiz",
  moduleTopics: Array<{ title: string; weekNumber?: number }> = []
): CurriculumQuizQuestion[] {
  const safeCount = Math.max(15, Math.min(20, count));
  const topics =
    moduleTopics.length > 0
      ? moduleTopics
      : [{ title: `${courseTitle} Core Architecture`, weekNumber: 1 }];

  return Array.from({ length: safeCount }, (_, idx) => {
    const topic = topics[idx % topics.length];
    const weekLabel = topic.weekNumber ? `Week ${topic.weekNumber}` : `Topic ${(idx % topics.length) + 1}`;
    const qType: "quiz" | "text" | "programming" =
      mode === "mixed"
        ? idx % 3 === 0
          ? "quiz"
          : idx % 3 === 1
            ? "text"
            : "programming"
        : mode;

    if (qType === "programming") {
      return {
        questionType: "programming",
        questionText: `${weekLabel} (${topic.title}) Coding Q${idx + 1}: Implement a validated solution applying concepts from ${topic.title}.`,
        options: ["", "", "", ""],
        correctOptionIndex: 0,
        programmingLanguage: "javascript",
        starterCode: `function solveTopicChallenge(input) {\n  // Apply ${topic.title} concepts\n  return input;\n}`,
        expectedKeywords: ["function", "return"],
        referenceAnswer: `function solveTopicChallenge(input) {\n  if (!input) return null;\n  return input;\n}`,
        explanation: `Applies key engineering concepts from ${topic.title} (${weekLabel}).`,
        difficulty: idx < 6 ? "easy" : idx < 14 ? "medium" : "hard",
      };
    }

    if (qType === "text") {
      return {
        questionType: "text",
        questionText: `${weekLabel} (${topic.title}) Written Q${idx + 1}: Explain the key architecture concepts, workflow, and validation covered in ${topic.title}.`,
        options: ["", "", "", ""],
        correctOptionIndex: 0,
        programmingLanguage: "javascript",
        starterCode: "",
        expectedKeywords: ["validation", "design", "workflow"],
        referenceAnswer:
          `Explain core workflow, edge-case validation, and trade-offs from ${topic.title}.`,
        explanation: `Covers key concepts from ${topic.title} (${weekLabel}).`,
        difficulty: idx < 6 ? "easy" : idx < 14 ? "medium" : "hard",
      };
    }

    return {
      questionType: "quiz",
      questionText: `Concept ${idx + 1} (${weekLabel} • ${topic.title}): Which practice demonstrates the recommended engineering approach covered in ${topic.title}?`,
      options: [
        `Apply the structured architecture and validation workflow from ${topic.title}`,
        "Skip error handling and bypass review checks",
        "Hardcode private credentials in browser scripts",
        "Disable automated tests before deployment",
      ],
      correctOptionIndex: 0,
      programmingLanguage: "javascript",
      starterCode: "",
      expectedKeywords: [],
      explanation: `Consistent application of ${topic.title} (${weekLabel}) ensures reliable results.`,
      difficulty: idx < 6 ? "easy" : idx < 14 ? "medium" : "hard",
    };
  });
}

export function createEmptyModule(index: number, weeklyQuizPair = false): CurriculumModule {
  const weekNumber = Math.floor(index / 2) + 1;
  const isSecondOfWeek = weeklyQuizPair && index % 2 === 1;
  const baseTitle = isSecondOfWeek
    ? `Week ${weekNumber} Topic Quiz & Assessment`
    : weeklyQuizPair
      ? `Week ${weekNumber} Core Topic`
      : `Module ${index + 1}`;
  const topicRef = `Week ${weekNumber} Topic`;

  return {
    weekNumber,
    title: baseTitle,
    description: isSecondOfWeek
      ? `Topics covered & evaluated 10-question quiz based on Week ${weekNumber} lessons.`
      : `Core concepts, video lectures, readings, and materials for Week ${weekNumber}.`,
    durationMinutes: isSecondOfWeek ? 30 : 60,
    submodules: isSecondOfWeek
      ? [
          {
            title: `Topics Covered & Assessment Brief (Week ${weekNumber})`,
            lessonType: "reading",
            textContent: `Review all lessons covered in Week ${weekNumber} before starting the topic quiz. Focus on key concepts, practical workflows, and edge cases.`,
            videoUrl: "",
            fileUrl: "",
            durationMinutes: 10,
          },
        ]
      : [
          {
            title: `${baseTitle} Overview`,
            lessonType: "reading",
            textContent: `Welcome to ${baseTitle}. Edit this heading and add the detailed topic notes students should study in Week ${weekNumber}.`,
            videoUrl: "",
            fileUrl: "",
            durationMinutes: 15,
          },
        ],
    quiz: {
      title: isSecondOfWeek
        ? `Week ${weekNumber} Quiz (10 Questions)`
        : `${baseTitle} Quiz (10 Questions)`,
      description: `Quiz based on ${topicRef} (75% passing score required).`,
      passPercentage: 75,
      durationMinutes: 20,
      questions: weeklyQuizPair
        ? isSecondOfWeek
          ? makeDefaultQuizQuestions(topicRef)
          : []
        : makeDefaultQuizQuestions(baseTitle),
    },
    assignmentEnabled: !weeklyQuizPair,
    assignment: {
      title: `${baseTitle} Practice Assignment`,
      description: `Write your practical notes or solution after completing ${baseTitle}. No 80% marks requirement.`,
      attachmentUrl: "",
      maxScore: 100,
    },
  };
}

export function createInitialCurriculumState(): CurriculumState {
  return {
    moduleCount: 0,
    modules: [],
    finalAssessmentEnabled: true,
    finalAssessment: {
      title: "Final Course Assessment (20 Quiz Concepts)",
      description:
        "Course-wide final assessment covering 20 concepts drawn from all weekly modules. Score at least 75% to unlock your verified certificate.",
      passPercentage: 75,
      durationMinutes: 45,
      presetMode: "quiz",
      questions: makeDefaultFinalQuestions("Course Mastery", 20, "quiz"),
    },
    finalAssignmentEnabled: false,
    finalAssignment: {
      title: "Final Capstone Assignment",
      description:
        "Complete this final course assignment after finishing all modules.",
      attachmentUrl: "",
      maxScore: 100,
    },
  };
}

/**
 * Converts a CurriculumState into the payload expected by `/api/admin/courses` and `/api/admin/curriculum`.
 */
export function serializeCurriculumPayload(state: CurriculumState) {
  return {
    moduleCount: Math.max(state.moduleCount, state.modules.length),
    modules: state.modules.map((m, idx) => ({
      id: m.id,
      weekNumber: m.weekNumber ?? Math.floor(idx / 2) + 1,
      title: m.title.trim() || `Module ${idx + 1}`,
      description: m.description.trim(),
      durationMinutes: Number(m.durationMinutes) || 45,
      submodules: m.submodules
        .filter((s) => s.title.trim().length > 0)
        .map((s) => ({
          id: s.id,
          title: s.title.trim(),
          lessonType: s.lessonType,
          textContent: s.textContent,
          videoUrl: s.videoUrl.trim() || null,
          fileUrl: s.fileUrl.trim() || null,
          durationMinutes: Number(s.durationMinutes) || 15,
        })),
      quiz:
        m.quiz.questions.length > 0
          ? {
              id: m.quiz.id,
              title: m.quiz.title.trim() || `${m.title} Quiz`,
              description: m.quiz.description.trim(),
              passPercentage: Number(m.quiz.passPercentage) || 75,
              durationMinutes: Number(m.quiz.durationMinutes) || 20,
              questions: m.quiz.questions.slice(0, 10).map((q) => ({
                id: q.id,
                questionType: "quiz" as const,
                questionText: q.questionText.trim(),
                options: q.options.map((o) => o.trim() || "Option") as [
                  string,
                  string,
                  string,
                  string,
                ],
                correctOptionIndex: q.correctOptionIndex,
                explanation: q.explanation.trim() || "Review the module lessons.",
                difficulty: q.difficulty,
              })),
            }
          : null,
      assignment: m.assignmentEnabled
        ? {
            id: m.assignment.id,
            title: m.assignment.title.trim() || `${m.title} Assignment`,
            description:
              m.assignment.description.trim() || "Write your solution for this module.",
            attachmentUrl: m.assignment.attachmentUrl.trim() || null,
            maxScore: Number(m.assignment.maxScore) || 100,
          }
        : null,
    })),
    finalAssessment:
      state.finalAssessmentEnabled &&
      state.modules.length > 0 &&
      state.finalAssessment.questions.length > 0
        ? {
            id: state.finalAssessment.id,
            title:
              state.finalAssessment.title.trim() || "Final Course Assignment Assessment",
            description:
              state.finalAssessment.description.trim() ||
              "Course-wide final assignment (75% passing score needed for certificate).",
            passPercentage: Number(state.finalAssessment.passPercentage) || 75,
            durationMinutes: Number(state.finalAssessment.durationMinutes) || 45,
            questions: state.finalAssessment.questions.slice(0, 20).map((q) => {
              const qType = q.questionType || "quiz";
              return {
                id: q.id,
                questionType: qType,
                questionText: q.questionText.trim() || "Final Question",
                options:
                  qType === "quiz"
                    ? q.options.map((o) => o.trim() || "Option")
                    : [],
                correctOptionIndex: qType === "quiz" ? q.correctOptionIndex : 0,
                programmingLanguage: q.programmingLanguage || "javascript",
                starterCode: q.starterCode || "",
                expectedKeywords: (q.expectedKeywords || []).filter(
                  (kw) => kw.trim().length > 0
                ),
                referenceAnswer: q.referenceAnswer || "",
                explanation: q.explanation.trim() || "Review course concepts.",
                difficulty: q.difficulty,
              };
            }),
          }
        : null,
    finalAssignment:
      !state.finalAssessmentEnabled &&
      state.finalAssignmentEnabled &&
      state.modules.length > 0
        ? {
            id: state.finalAssignment.id,
            title: state.finalAssignment.title.trim() || "Final Course Assignment",
            description:
              state.finalAssignment.description.trim() ||
              "Submit your final project after completing all modules.",
            attachmentUrl: state.finalAssignment.attachmentUrl.trim() || null,
            maxScore: Number(state.finalAssignment.maxScore) || 100,
          }
        : null,
  };
}

export function CourseCurriculumBuilder({
  value,
  onChange,
}: {
  value: CurriculumState;
  onChange: (next: CurriculumState) => void;
}) {
  const { toast } = useToast();
  const [expandedModuleIdx, setExpandedModuleIdx] = useState<number | null>(0);
  const [expandedQuizIdx, setExpandedQuizIdx] = useState<number | null>(null);
  const [finalAssessmentOpen, setFinalAssessmentOpen] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  const handleWeekCountChange = (rawWeeks: number) => {
    const weeks = Math.max(0, Math.min(16, Number.isFinite(rawWeeks) ? rawWeeks : 0));
    const count = weeks * 2;
    const current = [...value.modules];
    if (count > current.length) {
      for (let i = current.length; i < count; i++) {
        current.push(createEmptyModule(i, true));
      }
      setExpandedModuleIdx(Math.max(0, current.length - 2));
    } else if (count < current.length) {
      current.length = count;
    }

    const topicList = current
      .filter((_, idx) => idx % 2 === 0)
      .map((m, idx) => ({ title: m.title, weekNumber: m.weekNumber ?? idx + 1 }));
    const nextFinalCount = Math.max(
      15,
      Math.min(20, value.finalAssessment.questions.length || 20)
    );

    onChange({
      ...value,
      moduleCount: count,
      modules: current,
      finalAssessment: {
        ...value.finalAssessment,
        questions: makeDefaultFinalQuestions(
          "Course Mastery",
          nextFinalCount,
          value.finalAssessment.presetMode,
          topicList
        ),
      },
    });
  };

  const handleModuleCountChange = (rawCount: number) => {
    const count = Math.max(0, Math.min(32, Number.isFinite(rawCount) ? rawCount : 0));
    const current = [...value.modules];
    if (count > current.length) {
      for (let i = current.length; i < count; i++) {
        current.push(createEmptyModule(i, false));
      }
      setExpandedModuleIdx(count - 1);
    } else if (count < current.length) {
      current.length = count;
    }
    onChange({
      ...value,
      moduleCount: count,
      modules: current,
    });
  };

  const updateModule = (idx: number, patch: Partial<CurriculumModule>) => {
    const nextModules = value.modules.map((m, i) => (i === idx ? { ...m, ...patch } : m));
    onChange({ ...value, modules: nextModules });
  };

  const addSubmodule = (modIdx: number, lessonType: "reading" | "video" | "file") => {
    const mod = value.modules[modIdx];
    const nextIndex = mod.submodules.length + 1;
    const label =
      lessonType === "reading"
        ? "Topic Reading"
        : lessonType === "video"
          ? "Video Lesson"
          : "Resource File";
    const nextSub: CurriculumSubmodule = {
      title: `Submodule ${nextIndex}: ${label}`,
      lessonType,
      textContent:
        lessonType === "reading"
          ? "Enter the detailed topic explanation for students here..."
          : lessonType === "video"
            ? "Add video summary or key takeaways shown below the video player..."
            : "Add instructions or reading notes for this downloadable file...",
      videoUrl: "",
      fileUrl: "",
      durationMinutes: 15,
    };
    updateModule(modIdx, { submodules: [...mod.submodules, nextSub] });
  };

  const updateSubmodule = (
    modIdx: number,
    subIdx: number,
    patch: Partial<CurriculumSubmodule>
  ) => {
    const mod = value.modules[modIdx];
    const nextSubs = mod.submodules.map((s, i) => (i === subIdx ? { ...s, ...patch } : s));
    updateModule(modIdx, { submodules: nextSubs });
  };

  const removeSubmodule = (modIdx: number, subIdx: number) => {
    const mod = value.modules[modIdx];
    updateModule(modIdx, {
      submodules: mod.submodules.filter((_, i) => i !== subIdx),
    });
  };

  const uploadAsset = async (
    key: string,
    file: File,
    onUrl: (url: string) => void
  ) => {
    setUploadingKey(key);
    try {
      const url = await uploadMediaAsset(file);
      onUrl(url);
      toast({ title: "Uploaded", description: file.name, type: "success" });
    } catch (err) {
      toast({
        title: "Upload failed",
        description:
          err instanceof Error ? err.message : "Could not upload media file.",
        type: "error",
      });
    } finally {
      setUploadingKey(null);
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-4">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
          <div>
            <label className="text-xs font-semibold flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5 text-brand-primary" />
              Number of Weeks (2 Modules / Week)
            </label>
            <Input
              type="number"
              min={0}
              max={16}
              placeholder="e.g. 4 Weeks = 8 Modules"
              value={value.modules.length > 0 ? String(Math.ceil(value.modules.length / 2)) : ""}
              onChange={(e) => {
                const raw = e.target.value.replace(/^0+(?=\d)/, "");
                handleWeekCountChange(raw === "" ? 0 : parseInt(raw, 10));
              }}
              className="mt-1 bg-white dark:bg-slate-950"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Creates 2 modules per week: Module 1 = Topic, Module 2 = Topic Quiz.
            </p>
          </div>
          <div>
            <label className="text-xs font-semibold flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5 text-brand-primary" />
              Total Number of Modules *
            </label>
            <Input
              type="number"
              min={0}
              max={32}
              placeholder="0 (e.g. 8)"
              value={value.moduleCount > 0 ? String(value.moduleCount) : ""}
              onChange={(e) => {
                const raw = e.target.value.replace(/^0+(?=\d)/, "");
                handleModuleCountChange(raw === "" ? 0 : parseInt(raw, 10));
              }}
              className="mt-1 bg-white dark:bg-slate-950"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              Auto-syncs with weeks or adjust manually.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Badge variant="purple">
            {Math.ceil(value.modules.length / 2)} Weeks / {value.modules.length} Modules
          </Badge>
          <Badge variant="default">2nd Module / Week = Topic Quiz</Badge>
          <Badge variant="cyan">Final Assessment (20 Concept Qs &bull; 75% Pass)</Badge>
        </div>
      </div>

      {value.modules.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-4 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-3">
          <span>
            Set <strong>Number of Weeks</strong> above (e.g. 4 Weeks → 8 Modules: each week has 1 Topic Module + 1 Quiz Module) plus a 20-question Final Assessment from module topics.
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => handleWeekCountChange(4)}
          >
            <Plus className="h-3.5 w-3.5" /> Setup 4 Weeks (8 Modules)
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {value.modules.map((mod, modIdx) => {
            const isOpen = expandedModuleIdx === modIdx;
            const quizOpen = expandedQuizIdx === modIdx;
            return (
              <div
                key={modIdx}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setExpandedModuleIdx(isOpen ? null : modIdx)}
                  className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-900/60"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {isOpen ? (
                      <ChevronDown className="h-4 w-4 text-brand-primary shrink-0" />
                    ) : (
                      <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                    )}
                    <span className="font-bold text-sm truncate">
                      Week {mod.weekNumber ?? Math.floor(modIdx / 2) + 1} &bull; Module {modIdx + 1}:{" "}
                      {mod.title}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 text-xs text-slate-500">
                    <span>{mod.submodules.length} submodules</span>
                    <span>&bull;</span>
                    <span>{mod.quiz.questions.length}/10 quiz Qs</span>
                    {mod.assignmentEnabled && (
                      <>
                        <span>&bull;</span>
                        <span>Assignment</span>
                      </>
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="p-4 pt-2 border-t border-slate-200 dark:border-slate-800 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <label className="text-xs font-semibold">Module {modIdx + 1} Title *</label>
                        <Input
                          value={mod.title}
                          onChange={(e) => updateModule(modIdx, { title: e.target.value })}
                          className="mt-1"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-semibold">Duration (mins)</label>
                        <Input
                          type="number"
                          min={5}
                          value={mod.durationMinutes}
                          onChange={(e) =>
                            updateModule(modIdx, {
                              durationMinutes: parseInt(e.target.value || "45", 10),
                            })
                          }
                          className="mt-1"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-semibold">Module Description</label>
                      <Input
                        value={mod.description}
                        onChange={(e) => updateModule(modIdx, { description: e.target.value })}
                        placeholder="Brief summary of what students learn in this module"
                        className="mt-1"
                      />
                    </div>

                    {/* Submodules section */}
                    <div className="space-y-3 rounded-lg border border-slate-200 dark:border-slate-800 p-3 bg-slate-50/60 dark:bg-slate-900/30">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                          Submodules ({mod.submodules.length})
                        </h4>
                        <div className="flex flex-wrap gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => addSubmodule(modIdx, "reading")}
                          >
                            <FileText className="h-3.5 w-3.5" /> + Text Topic
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => addSubmodule(modIdx, "video")}
                          >
                            <Video className="h-3.5 w-3.5" /> + Video
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => addSubmodule(modIdx, "file")}
                          >
                            <Upload className="h-3.5 w-3.5" /> + File
                          </Button>
                        </div>
                      </div>

                      {mod.submodules.map((sub, subIdx) => (
                        <div
                          key={subIdx}
                          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-brand-primary">
                              Submodule {modIdx + 1}.{subIdx + 1}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-semibold text-slate-500">
                                What to add:
                              </span>
                              <Select
                                value={sub.lessonType}
                                onChange={(e) =>
                                  updateSubmodule(modIdx, subIdx, {
                                    lessonType: e.target.value as "reading" | "video" | "file",
                                  })
                                }
                                className="h-8 text-xs w-40"
                              >
                                <option value="reading">Text (Heading + Data)</option>
                                <option value="video">Video + Description</option>
                                <option value="file">File (PDF / Doc / Slides)</option>
                              </Select>
                              <button
                                type="button"
                                onClick={() => removeSubmodule(modIdx, subIdx)}
                                className="text-rose-500 hover:text-rose-700 p-1"
                                title="Remove submodule"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                            <div className="sm:col-span-3">
                              <label className="text-[11px] font-semibold">
                                {sub.lessonType === "reading"
                                  ? "Topic Heading *"
                                  : sub.lessonType === "video"
                                    ? "Video Title *"
                                    : "File Title *"}
                              </label>
                              <Input
                                value={sub.title}
                                onChange={(e) =>
                                  updateSubmodule(modIdx, subIdx, { title: e.target.value })
                                }
                                placeholder="Submodule heading..."
                                className="mt-1"
                              />
                            </div>
                            <div>
                              <label className="text-[11px] font-semibold">Minutes</label>
                              <Input
                                type="number"
                                min={1}
                                value={sub.durationMinutes}
                                onChange={(e) =>
                                  updateSubmodule(modIdx, subIdx, {
                                    durationMinutes: parseInt(e.target.value || "15", 10),
                                  })
                                }
                                className="mt-1"
                              />
                            </div>
                          </div>

                          {sub.lessonType === "reading" && (
                            <div>
                              <label className="text-[11px] font-semibold">
                                Topic Content / Data (Shown under the heading in Student View)
                              </label>
                              <Textarea
                                rows={3}
                                value={sub.textContent}
                                onChange={(e) =>
                                  updateSubmodule(modIdx, subIdx, { textContent: e.target.value })
                                }
                                placeholder="Write the structured text content, key explanations, code examples..."
                                className="mt-1"
                              />
                            </div>
                          )}

                          {sub.lessonType === "video" && (
                            <div className="space-y-2">
                              <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
                                <div className="flex-1">
                                  <label className="text-[11px] font-semibold">
                                    Video URL (YouTube / MP4 / Uploaded)
                                  </label>
                                  <Input
                                    value={sub.videoUrl}
                                    onChange={(e) =>
                                      updateSubmodule(modIdx, subIdx, { videoUrl: e.target.value })
                                    }
                                    placeholder="https://... or upload video file ->"
                                    className="mt-1"
                                  />
                                </div>
                                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0">
                                  <Upload className="h-3.5 w-3.5" />
                                  {uploadingKey === `v-${modIdx}-${subIdx}`
                                    ? "Uploading..."
                                    : "Upload Video"}
                                  <input
                                    type="file"
                                    accept=".mp4,.webm,.mov,.m4v,.ogg,.mkv,.avi,video/*"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      e.target.value = "";
                                      if (f)
                                        uploadAsset(`v-${modIdx}-${subIdx}`, f, (url) =>
                                          updateSubmodule(modIdx, subIdx, { videoUrl: url })
                                        );
                                    }}
                                  />
                                </label>
                              </div>
                              <p className="text-[11px] text-slate-400">
                                Supports direct video upload (MP4/WebM/MOV/MKV) or YouTube/Vimeo/direct MP4 URL.
                              </p>
                              <div>
                                <label className="text-[11px] font-semibold">
                                  Video Description
                                </label>
                                <Textarea
                                  rows={2}
                                  value={sub.textContent}
                                  onChange={(e) =>
                                    updateSubmodule(modIdx, subIdx, {
                                      textContent: e.target.value,
                                    })
                                  }
                                  placeholder="Explain what this video covers..."
                                  className="mt-1"
                                />
                              </div>
                            </div>
                          )}

                          {sub.lessonType === "file" && (
                            <div className="space-y-2">
                              <div className="flex flex-col sm:flex-row gap-2 sm:items-end">
                                <div className="flex-1">
                                  <label className="text-[11px] font-semibold">
                                    File URL (PDF / DOCX / PPTX / ZIP / TXT)
                                  </label>
                                  <Input
                                    value={sub.fileUrl}
                                    onChange={(e) =>
                                      updateSubmodule(modIdx, subIdx, { fileUrl: e.target.value })
                                    }
                                    placeholder="https://... or upload file ->"
                                    className="mt-1"
                                  />
                                </div>
                                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0">
                                  <Upload className="h-3.5 w-3.5" />
                                  {uploadingKey === `f-${modIdx}-${subIdx}`
                                    ? "Uploading..."
                                    : "Upload File"}
                                  <input
                                    type="file"
                                    accept=".pdf,.txt,.csv,.zip,.doc,.docx,.ppt,.pptx"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      e.target.value = "";
                                      if (f)
                                        uploadAsset(`f-${modIdx}-${subIdx}`, f, (url) =>
                                          updateSubmodule(modIdx, subIdx, { fileUrl: url })
                                        );
                                    }}
                                  />
                                </label>
                              </div>
                              <div>
                                <label className="text-[11px] font-semibold">
                                  File Notes / Summary
                                </label>
                                <Textarea
                                  rows={2}
                                  value={sub.textContent}
                                  onChange={(e) =>
                                    updateSubmodule(modIdx, subIdx, {
                                      textContent: e.target.value,
                                    })
                                  }
                                  placeholder="Instructions for studying this file..."
                                  className="mt-1"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Module 10-question Quiz section */}
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setExpandedQuizIdx(quizOpen ? null : modIdx)}
                          className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100"
                        >
                          <HelpCircle className="h-3.5 w-3.5 text-brand-primary" />
                          Module Quiz ({mod.quiz.questions.length} / 10 Questions)
                          {quizOpen ? (
                            <ChevronDown className="h-3.5 w-3.5" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            updateModule(modIdx, {
                              quiz: {
                                ...mod.quiz,
                                title: mod.quiz.title || `${mod.title} Quiz (10 Questions)`,
                                questions: makeDefaultQuizQuestions(mod.title),
                              },
                            })
                          }
                        >
                          <Sparkles className="h-3.5 w-3.5" /> Reset / Auto-Fill 10 Qs
                        </Button>
                      </div>

                      {quizOpen && (
                        <div className="space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <Input
                              value={mod.quiz.title}
                              onChange={(e) =>
                                updateModule(modIdx, {
                                  quiz: { ...mod.quiz, title: e.target.value },
                                })
                              }
                              placeholder="Quiz Title"
                              className="sm:col-span-2"
                            />
                            <Input
                              type="number"
                              min={50}
                              max={100}
                              value={mod.quiz.passPercentage}
                              onChange={(e) =>
                                updateModule(modIdx, {
                                  quiz: {
                                    ...mod.quiz,
                                    passPercentage: parseInt(e.target.value || "75", 10),
                                  },
                                })
                              }
                              placeholder="Pass %"
                            />
                          </div>

                          {mod.quiz.questions.map((q, qIdx) => (
                            <div
                              key={qIdx}
                              className="rounded-lg bg-slate-50 dark:bg-slate-900/50 p-2.5 space-y-2 border border-slate-200 dark:border-slate-800"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-bold">Q{qIdx + 1}</span>
                                <Select
                                  value={String(q.correctOptionIndex)}
                                  onChange={(e) => {
                                    const nextQs = [...mod.quiz.questions];
                                    nextQs[qIdx] = {
                                      ...q,
                                      correctOptionIndex: parseInt(e.target.value, 10),
                                    };
                                    updateModule(modIdx, {
                                      quiz: { ...mod.quiz, questions: nextQs },
                                    });
                                  }}
                                  className="h-7 text-[11px] w-36"
                                >
                                  <option value="0">Correct: Option A</option>
                                  <option value="1">Correct: Option B</option>
                                  <option value="2">Correct: Option C</option>
                                  <option value="3">Correct: Option D</option>
                                </Select>
                              </div>
                              <Input
                                value={q.questionText}
                                onChange={(e) => {
                                  const nextQs = [...mod.quiz.questions];
                                  nextQs[qIdx] = { ...q, questionText: e.target.value };
                                  updateModule(modIdx, {
                                    quiz: { ...mod.quiz, questions: nextQs },
                                  });
                                }}
                                placeholder={`Question ${qIdx + 1}`}
                              />
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                {q.options.map((opt, optIdx) => (
                                  <Input
                                    key={optIdx}
                                    value={opt}
                                    onChange={(e) => {
                                      const nextOpts = [...q.options] as [
                                        string,
                                        string,
                                        string,
                                        string,
                                      ];
                                      nextOpts[optIdx] = e.target.value;
                                      const nextQs = [...mod.quiz.questions];
                                      nextQs[qIdx] = { ...q, options: nextOpts };
                                      updateModule(modIdx, {
                                        quiz: { ...mod.quiz, questions: nextQs },
                                      });
                                    }}
                                    placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                                  />
                                ))}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Module Assignment section */}
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-2">
                      <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={mod.assignmentEnabled}
                          onChange={(e) =>
                            updateModule(modIdx, { assignmentEnabled: e.target.checked })
                          }
                        />
                        <ClipboardList className="h-3.5 w-3.5 text-brand-primary" />
                        Include Module {modIdx + 1} Written Assignment (Students write after
                        completing this module — no 80% marks required)
                      </label>
                      {mod.assignmentEnabled && (
                        <div className="space-y-2 pt-1">
                          <Input
                            value={mod.assignment.title}
                            onChange={(e) =>
                              updateModule(modIdx, {
                                assignment: { ...mod.assignment, title: e.target.value },
                              })
                            }
                            placeholder="Module assignment title"
                          />
                          <Textarea
                            rows={2}
                            value={mod.assignment.description}
                            onChange={(e) =>
                              updateModule(modIdx, {
                                assignment: { ...mod.assignment, description: e.target.value },
                              })
                            }
                            placeholder="Assignment prompt / deliverables..."
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {/* Final Course Assignment / Assessment (15-20 Qs: Quiz, Text, or Programming • 75% Pass for Certificate) */}
          <div className="rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/50 dark:bg-indigo-950/20 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-xs font-bold text-indigo-900 dark:text-indigo-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={value.finalAssessmentEnabled}
                  onChange={(e) =>
                    onChange({ ...value, finalAssessmentEnabled: e.target.checked })
                  }
                />
                Final Assignment on Entire Course (15–20 Questions • 75% Needed for Certificate)
              </label>
              {value.finalAssessmentEnabled && (
                <button
                  type="button"
                  onClick={() => setFinalAssessmentOpen(!finalAssessmentOpen)}
                  className="text-xs font-semibold text-indigo-700 dark:text-cyan-400 flex items-center gap-1"
                >
                  {finalAssessmentOpen ? "Hide Questions" : `Edit ${value.finalAssessment.questions.length} Questions`}
                  {finalAssessmentOpen ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>

            {value.finalAssessmentEnabled && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-semibold">Final Assessment Title</label>
                    <Input
                      value={value.finalAssessment.title}
                      onChange={(e) =>
                        onChange({
                          ...value,
                          finalAssessment: { ...value.finalAssessment, title: e.target.value },
                        })
                      }
                      className="mt-1 bg-white dark:bg-slate-950"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold">Total Questions (15–20)</label>
                    <Select
                      value={String(
                        Math.max(15, Math.min(20, value.finalAssessment.questions.length || 20))
                      )}
                      onChange={(e) => {
                        const targetCount = parseInt(e.target.value, 10);
                        const topicList = value.modules.map((m, i) => ({
                          title: m.title,
                          weekNumber: m.weekNumber ?? Math.floor(i / 2) + 1,
                        }));
                        onChange({
                          ...value,
                          finalAssessment: {
                            ...value.finalAssessment,
                            questions: makeDefaultFinalQuestions(
                              "Course Mastery",
                              targetCount,
                              value.finalAssessment.presetMode,
                              topicList
                            ),
                          },
                        });
                      }}
                      className="mt-1 bg-white dark:bg-slate-950"
                    >
                      {[15, 16, 17, 18, 19, 20].map((cnt) => (
                        <option key={cnt} value={cnt}>
                          {cnt} Questions
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold">Format Preset</label>
                    <Select
                      value={value.finalAssessment.presetMode}
                      onChange={(e) => {
                        const mode = e.target.value as "quiz" | "text" | "programming" | "mixed";
                        const targetCount = Math.max(
                          15,
                          Math.min(20, value.finalAssessment.questions.length || 20)
                        );
                        const topicList = value.modules.map((m, i) => ({
                          title: m.title,
                          weekNumber: m.weekNumber ?? Math.floor(i / 2) + 1,
                        }));
                        onChange({
                          ...value,
                          finalAssessment: {
                            ...value.finalAssessment,
                            presetMode: mode,
                            questions: makeDefaultFinalQuestions(
                              "Course Mastery",
                              targetCount,
                              mode,
                              topicList
                            ),
                          },
                        });
                      }}
                      className="mt-1 bg-white dark:bg-slate-950"
                    >
                      <option value="quiz">MCQ Quiz (15–20 Qs)</option>
                      <option value="text">Text-Based Questions</option>
                      <option value="programming">Programming Questions</option>
                      <option value="mixed">Mixed (Quiz + Text + Code)</option>
                    </Select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-slate-600 dark:text-slate-300">
                    Configured: <strong>{value.finalAssessment.questions.length} questions</strong>{" "}
                    &bull; Minimum <strong>75% marks</strong> required to unlock certificate.
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const topicList = value.modules.map((m, i) => ({
                          title: m.title,
                          weekNumber: m.weekNumber ?? Math.floor(i / 2) + 1,
                        }));
                        const targetCount = Math.max(
                          15,
                          Math.min(20, value.finalAssessment.questions.length || 20)
                        );
                        onChange({
                          ...value,
                          finalAssessment: {
                            ...value.finalAssessment,
                            questions: makeDefaultFinalQuestions(
                              "Course Mastery",
                              targetCount,
                              value.finalAssessment.presetMode,
                              topicList
                            ),
                          },
                        });
                        setFinalAssessmentOpen(true);
                        toast({
                          title: "Final Questions Synced",
                          description: `Generated ${targetCount} concept questions from your weekly module topics.`,
                          type: "success",
                        });
                      }}
                    >
                      <Sparkles className="h-3.5 w-3.5" /> Sync from Module Topics
                    </Button>
                    {value.finalAssessment.questions.length < 20 && (
                      <>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const nextQs = [
                              ...value.finalAssessment.questions,
                              makeDefaultFinalQuestions("Course Mastery", 15, "quiz")[0],
                            ];
                            onChange({
                              ...value,
                              finalAssessment: { ...value.finalAssessment, questions: nextQs },
                            });
                            setFinalAssessmentOpen(true);
                          }}
                        >
                          + Quiz Q
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const nextQs = [
                              ...value.finalAssessment.questions,
                              makeDefaultFinalQuestions("Course Mastery", 15, "text")[0],
                            ];
                            onChange({
                              ...value,
                              finalAssessment: { ...value.finalAssessment, questions: nextQs },
                            });
                            setFinalAssessmentOpen(true);
                          }}
                        >
                          + Text Q
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const nextQs = [
                              ...value.finalAssessment.questions,
                              makeDefaultFinalQuestions("Course Mastery", 15, "programming")[0],
                            ];
                            onChange({
                              ...value,
                              finalAssessment: { ...value.finalAssessment, questions: nextQs },
                            });
                            setFinalAssessmentOpen(true);
                          }}
                        >
                          + Programming Q
                        </Button>
                      </>
                    )}
                  </div>
                </div>

                {finalAssessmentOpen && (
                  <div className="space-y-3 pt-2 border-t border-indigo-200 dark:border-indigo-900">
                    {value.finalAssessment.questions.map((fq, fqIdx) => {
                      const qType = fq.questionType || "quiz";
                      const updateFinalQ = (patch: Partial<CurriculumQuizQuestion>) => {
                        const nextQs = [...value.finalAssessment.questions];
                        nextQs[fqIdx] = { ...fq, ...patch };
                        onChange({
                          ...value,
                          finalAssessment: { ...value.finalAssessment, questions: nextQs },
                        });
                      };

                      return (
                        <div
                          key={fqIdx}
                          className="rounded-lg bg-white dark:bg-slate-950 p-3 space-y-2 border border-slate-200 dark:border-slate-800"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-indigo-700 dark:text-cyan-400">
                              Final Question {fqIdx + 1}
                            </span>
                            <div className="flex items-center gap-2">
                              <Select
                                value={qType}
                                onChange={(e) =>
                                  updateFinalQ({
                                    questionType: e.target.value as "quiz" | "text" | "programming",
                                    options:
                                      e.target.value === "quiz"
                                        ? ["Option A", "Option B", "Option C", "Option D"]
                                        : ["", "", "", ""],
                                  })
                                }
                                className="h-7 text-[11px] w-40"
                              >
                                <option value="quiz">MCQ Quiz</option>
                                <option value="text">Text-Based Question</option>
                                <option value="programming">Programming Question</option>
                              </Select>
                              {qType === "quiz" && (
                                <Select
                                  value={String(fq.correctOptionIndex)}
                                  onChange={(e) =>
                                    updateFinalQ({
                                      correctOptionIndex: parseInt(e.target.value, 10),
                                    })
                                  }
                                  className="h-7 text-[11px] w-36"
                                >
                                  <option value="0">Correct: A</option>
                                  <option value="1">Correct: B</option>
                                  <option value="2">Correct: C</option>
                                  <option value="3">Correct: D</option>
                                </Select>
                              )}
                              {value.finalAssessment.questions.length > 15 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onChange({
                                      ...value,
                                      finalAssessment: {
                                        ...value.finalAssessment,
                                        questions: value.finalAssessment.questions.filter(
                                          (_, idx) => idx !== fqIdx
                                        ),
                                      },
                                    })
                                  }
                                  className="text-rose-500 hover:text-rose-700 p-1"
                                  title="Remove question"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <Textarea
                            rows={2}
                            value={fq.questionText}
                            onChange={(e) => updateFinalQ({ questionText: e.target.value })}
                            placeholder={`Enter Final Question ${fqIdx + 1} prompt...`}
                          />

                          {qType === "quiz" && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                              {fq.options.map((opt, oIdx) => (
                                <Input
                                  key={oIdx}
                                  value={opt}
                                  onChange={(e) => {
                                    const nextOpts = [...fq.options] as [
                                      string,
                                      string,
                                      string,
                                      string,
                                    ];
                                    nextOpts[oIdx] = e.target.value;
                                    updateFinalQ({ options: nextOpts });
                                  }}
                                  placeholder={`Option ${String.fromCharCode(65 + oIdx)}`}
                                />
                              ))}
                            </div>
                          )}

                          {qType === "text" && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <Input
                                value={(fq.expectedKeywords || []).join(", ")}
                                onChange={(e) =>
                                  updateFinalQ({
                                    expectedKeywords: e.target.value
                                      .split(",")
                                      .map((k) => k.trim())
                                      .filter(Boolean),
                                  })
                                }
                                placeholder="Expected keywords (comma-separated, e.g. validation, api, cache)"
                              />
                              <Input
                                value={fq.referenceAnswer || ""}
                                onChange={(e) => updateFinalQ({ referenceAnswer: e.target.value })}
                                placeholder="Model reference answer (shown in feedback)"
                              />
                            </div>
                          )}

                          {qType === "programming" && (
                            <div className="space-y-2">
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <Select
                                  value={fq.programmingLanguage || "javascript"}
                                  onChange={(e) =>
                                    updateFinalQ({ programmingLanguage: e.target.value })
                                  }
                                >
                                  <option value="javascript">JavaScript</option>
                                  <option value="python">Python</option>
                                  <option value="typescript">TypeScript</option>
                                  <option value="sql">SQL</option>
                                  <option value="java">Java</option>
                                  <option value="cpp">C++</option>
                                </Select>
                                <Input
                                  value={(fq.expectedKeywords || []).join(", ")}
                                  onChange={(e) =>
                                    updateFinalQ({
                                      expectedKeywords: e.target.value
                                        .split(",")
                                        .map((k) => k.trim())
                                        .filter(Boolean),
                                    })
                                  }
                                  placeholder="Required code constructs/keywords (comma-separated)"
                                />
                              </div>
                              <Textarea
                                rows={3}
                                value={fq.starterCode || ""}
                                onChange={(e) => updateFinalQ({ starterCode: e.target.value })}
                                placeholder="Starter code template shown in student code editor..."
                                className="font-mono text-xs"
                              />
                              <Textarea
                                rows={2}
                                value={fq.referenceAnswer || ""}
                                onChange={(e) => updateFinalQ({ referenceAnswer: e.target.value })}
                                placeholder="Reference solution..."
                                className="font-mono text-xs"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
