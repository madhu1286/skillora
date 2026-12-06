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
  questionText: string;
  options: [string, string, string, string];
  correctOptionIndex: number;
  explanation: string;
  difficulty: "easy" | "medium" | "hard";
}

export interface CurriculumModule {
  id?: string;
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
    questionText: `${moduleTitle} — Question ${idx + 1}: Which approach demonstrates the recommended standard covered in this module?`,
    options: [
      `Apply the structured workflow from ${moduleTitle}`,
      "Bypass testing and skip documentation",
      "Store unencrypted credentials in frontend code",
      "Ignore input validation and edge cases",
    ],
    correctOptionIndex: 0,
    explanation: `Following the core methodology in ${moduleTitle} yields maintainable, production-safe outcomes.`,
    difficulty: idx < 4 ? "easy" : idx < 8 ? "medium" : "hard",
  }));
}

export function createEmptyModule(index: number): CurriculumModule {
  const title = `Module ${index + 1}`;
  return {
    title,
    description: `Core concepts, hands-on topics, quiz, and assignment for ${title}.`,
    durationMinutes: 60,
    submodules: [
      {
        title: `${title} Overview`,
        lessonType: "reading",
        textContent: `Welcome to ${title}. Edit this heading and add the detailed topic notes students should read before moving to the next submodule.`,
        videoUrl: "",
        fileUrl: "",
        durationMinutes: 15,
      },
    ],
    quiz: {
      title: `${title} Quiz (10 Questions)`,
      description: `Complete all submodules in ${title} to unlock this 10-question quiz (75% passing score).`,
      passPercentage: 75,
      durationMinutes: 20,
      questions: makeDefaultQuizQuestions(title),
    },
    assignmentEnabled: true,
    assignment: {
      title: `${title} Practice Assignment`,
      description: `Submit your work or summary applying the concepts covered in ${title}. Students must attempt at least 80% of module assignments.`,
      attachmentUrl: "",
      maxScore: 100,
    },
  };
}

export function createInitialCurriculumState(): CurriculumState {
  return {
    moduleCount: 0,
    modules: [],
    finalAssignmentEnabled: true,
    finalAssignment: {
      title: "Final Capstone Assignment",
      description:
        "Complete this final course assignment after finishing all modules and quizzes to unlock course completion and your verified certificate.",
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
              m.assignment.description.trim() || "Complete the module assignment task.",
            attachmentUrl: m.assignment.attachmentUrl.trim() || null,
            maxScore: Number(m.assignment.maxScore) || 100,
          }
        : null,
    })),
    finalAssignment:
      state.finalAssignmentEnabled && state.modules.length > 0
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
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  const handleModuleCountChange = (rawCount: number) => {
    const count = Math.max(0, Math.min(24, Number.isFinite(rawCount) ? rawCount : 0));
    const current = [...value.modules];
    if (count > current.length) {
      for (let i = current.length; i < count; i++) {
        current.push(createEmptyModule(i));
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
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Upload failed", description: data.error, type: "error" });
        return;
      }
      onUrl(data.url);
      toast({ title: "Uploaded", description: file.name, type: "success" });
    } catch {
      toast({ title: "Upload error", description: "Please retry.", type: "error" });
    } finally {
      setUploadingKey(null);
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="sm:w-64">
          <label className="text-xs font-semibold flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 text-brand-primary" />
            Number of Modules *
          </label>
          <Input
            type="number"
            min={0}
            max={24}
            placeholder="0 (e.g. 3)"
            value={value.moduleCount > 0 ? String(value.moduleCount) : ""}
            onChange={(e) => {
              const raw = e.target.value.replace(/^0+(?=\d)/, "");
              handleModuleCountChange(raw === "" ? 0 : parseInt(raw, 10));
            }}
            className="mt-1 bg-white dark:bg-slate-950"
          />
          <p className="text-[11px] text-slate-500 mt-1">
            Each module contains submodules, a 10-question quiz, and an assignment.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Badge variant="purple">{value.modules.length} Modules Configured</Badge>
          <Badge variant="default">10-Q Quiz / Module</Badge>
          <Badge variant="cyan">&ge;80% Module Assignments + Final</Badge>
        </div>
      </div>

      {value.modules.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-4 text-xs text-slate-500 flex items-center justify-between gap-3">
          <span>
            Set <strong>Number of Modules</strong> above (e.g. 3 or 5) to configure module topics,
            videos, files, 10-question quizzes, and assignments.
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => handleModuleCountChange(3)}
          >
            <Plus className="h-3.5 w-3.5" /> Add 3 Modules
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
                      Module {modIdx + 1}: {mod.title}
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
                                    accept="video/mp4,video/webm,video/quicktime"
                                    className="hidden"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0];
                                      if (f)
                                        uploadAsset(`v-${modIdx}-${subIdx}`, f, (url) =>
                                          updateSubmodule(modIdx, subIdx, { videoUrl: url })
                                        );
                                    }}
                                  />
                                </label>
                              </div>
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
                        Include Module {modIdx + 1} Assignment (Students must attempt &ge;80% of
                        module assignments)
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

          {/* Final Course Assignment */}
          <div className="rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/50 dark:bg-indigo-950/20 p-4 space-y-2.5">
            <label className="flex items-center gap-2 text-xs font-bold text-indigo-900 dark:text-indigo-200 cursor-pointer">
              <input
                type="checkbox"
                checked={value.finalAssignmentEnabled}
                onChange={(e) =>
                  onChange({ ...value, finalAssignmentEnabled: e.target.checked })
                }
              />
              Final Assignment After All Modules (Required to Complete the Course)
            </label>
            {value.finalAssignmentEnabled && (
              <div className="space-y-2">
                <Input
                  value={value.finalAssignment.title}
                  onChange={(e) =>
                    onChange({
                      ...value,
                      finalAssignment: { ...value.finalAssignment, title: e.target.value },
                    })
                  }
                  placeholder="Final Course Assignment Title"
                  className="bg-white dark:bg-slate-950"
                />
                <Textarea
                  rows={2}
                  value={value.finalAssignment.description}
                  onChange={(e) =>
                    onChange({
                      ...value,
                      finalAssignment: {
                        ...value.finalAssignment,
                        description: e.target.value,
                      },
                    })
                  }
                  placeholder="Describe the final capstone assignment required after completing all modules..."
                  className="bg-white dark:bg-slate-950"
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
