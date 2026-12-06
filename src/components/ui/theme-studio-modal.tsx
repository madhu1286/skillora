"use client";

import React, { useEffect, useState } from "react";
import {
  Check,
  Image as ImageIcon,
  Moon,
  Palette,
  RotateCcw,
  Sliders,
  Sun,
  Upload,
  X,
} from "lucide-react";
import {
  ALL_THEME_PRESETS,
  DARK_THEME_PRESETS,
  LIGHT_THEME_PRESETS,
  type ThemeMode,
  type ThemeTokens,
} from "@/lib/themes/presets";
import { useTheme } from "@/components/ui/theme-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const COLOR_FIELDS: Array<{ key: keyof ThemeTokens; label: string }> = [
  { key: "background", label: "Page Background" },
  { key: "card", label: "Card / Surface" },
  { key: "foreground", label: "Text Color" },
  { key: "primary", label: "Primary Color" },
  { key: "accent", label: "Accent Color" },
  { key: "border", label: "Border Color" },
  { key: "gradientFrom", label: "Hero Start" },
  { key: "gradientVia", label: "Hero Middle" },
  { key: "gradientTo", label: "Hero End" },
];

export function ThemeStudioModal() {
  const {
    mode,
    setMode,
    lightPresetId,
    darkPresetId,
    lightTokens,
    darkTokens,
    isCustomized,
    selectPreset,
    updateModeTokens,
    resetModeTheme,
    studioOpen,
    setStudioOpen,
  } = useTheme();

  const [editingMode, setEditingMode] = useState<ThemeMode>(mode);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    if (studioOpen) {
      setEditingMode(mode);
      setUploadError(null);
    }
  }, [studioOpen, mode]);

  if (!studioOpen) return null;

  const presets =
    editingMode === "dark" ? DARK_THEME_PRESETS : LIGHT_THEME_PRESETS;
  const activePresetForTab =
    editingMode === "dark" ? darkPresetId : lightPresetId;
  const tokens = editingMode === "dark" ? darkTokens : lightTokens;
  const customized = isCustomized(editingMode);

  const handleModeTab = (next: ThemeMode) => {
    setEditingMode(next);
    setMode(next);
    setUploadError(null);
  };

  const handleCustomBgFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);

    if (!file.type.startsWith("image/")) {
      setUploadError("Please select an image file (PNG, JPG, WebP, SVG).");
      return;
    }

    // Try authenticated upload API first if logged in; fallback to local Data URL
    // when small enough (< 1.5MB) so public visitors can also customize.
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      if (res.ok) {
        const data = (await res.json()) as { url?: string };
        if (data.url) {
          updateModeTokens(editingMode, { backdropImage: data.url });
          return;
        }
      }
    } catch {
      // Fallback to FileReader below
    }

    if (file.size > 1_500_000) {
      setUploadError(
        "Image is larger than 1.5 MB for guest local storage. Use a smaller image or paste an image URL."
      );
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        updateModeTokens(editingMode, { backdropImage: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-950/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Theme Gallery and Mode Customizer"
    >
      <div className="w-full max-w-5xl max-h-[92vh] overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--card)] text-[var(--card-foreground)] shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-[var(--border)]">
          <div className="flex items-center gap-3">
            <div
              className="h-10 w-10 rounded-2xl flex items-center justify-center text-white shadow-sm"
              style={{
                background: `linear-gradient(135deg, ${tokens.primary}, ${tokens.accent})`,
              }}
            >
              <Palette className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight">
                Theme Gallery &amp; Customizer
              </h2>
              <p className="text-xs opacity-70">
                Choose a Light or Dark theme image preset, or customize colors &amp; backdrop artwork live.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl p-1 border border-[var(--border)] bg-[var(--muted)]">
              <button
                type="button"
                onClick={() => handleModeTab("light")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                  editingMode === "light"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "opacity-75 hover:opacity-100"
                )}
              >
                <Sun className="h-3.5 w-3.5 text-amber-500" />
                Light Mode ({LIGHT_THEME_PRESETS.length})
              </button>
              <button
                type="button"
                onClick={() => handleModeTab("dark")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                  editingMode === "dark"
                    ? "bg-slate-900 text-white shadow-sm"
                    : "opacity-75 hover:opacity-100"
                )}
              >
                <Moon className="h-3.5 w-3.5 text-cyan-400" />
                Dark Mode ({DARK_THEME_PRESETS.length})
              </button>
            </div>

            <button
              type="button"
              onClick={() => setStudioOpen(false)}
              className="rounded-xl p-2 hover:bg-[var(--muted)] transition-colors cursor-pointer"
              aria-label="Close theme customizer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Section 1: Theme Image Presets */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-[var(--primary)]" />
                <h3 className="text-sm font-bold uppercase tracking-wider opacity-80">
                  {editingMode === "dark" ? "Dark Mode" : "Light Mode"} Theme Images
                </h3>
              </div>
              <span className="text-xs opacity-70">
                Click any theme image to apply immediately
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {presets.map((preset) => {
                const selected = activePresetForTab === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => selectPreset(preset.id)}
                    className={cn(
                      "group text-left rounded-2xl border overflow-hidden transition-all cursor-pointer bg-[var(--background)]",
                      selected
                        ? "ring-2 ring-[var(--primary)] border-[var(--primary)] shadow-md"
                        : "border-[var(--border)] hover:border-[var(--primary)]/60"
                    )}
                  >
                    <div className="relative aspect-[5/3] w-full overflow-hidden bg-slate-900/10">
                      <img
                        src={preset.previewImage}
                        alt={`${preset.name} (${preset.mode} mode theme preview)`}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      {selected && (
                        <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-[var(--primary)] text-[var(--primary-foreground)] px-2.5 py-0.5 text-[11px] font-bold shadow">
                          <Check className="h-3 w-3" />
                          {customized ? "Modified" : "Active"}
                        </span>
                      )}
                    </div>
                    <div className="p-3 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold truncate">{preset.name}</p>
                        <div className="flex items-center gap-1 shrink-0">
                          <span
                            className="h-3 w-3 rounded-full border border-black/15"
                            style={{ backgroundColor: preset.tokens.background }}
                          />
                          <span
                            className="h-3 w-3 rounded-full"
                            style={{ backgroundColor: preset.tokens.primary }}
                          />
                          <span
                            className="h-3 w-3 rounded-full"
                            style={{ backgroundColor: preset.tokens.accent }}
                          />
                        </div>
                      </div>
                      <p className="text-[11px] opacity-70 line-clamp-2">
                        {preset.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 2: Modify Existing Light or Dark Mode */}
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4 sm:p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sliders className="h-4 w-4 text-[var(--accent)]" />
                <div>
                  <h3 className="text-sm font-bold">
                    Modify {editingMode === "dark" ? "Dark Mode" : "Light Mode"} Colors &amp; Background Image
                  </h3>
                  <p className="text-xs opacity-70">
                    Your customizations are saved separately for Light and Dark modes.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => resetModeTheme(editingMode)}
                disabled={!customized}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset {editingMode === "dark" ? "Dark" : "Light"} Mode
              </Button>
            </div>

            {/* Color Pickers */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {COLOR_FIELDS.map((field) => {
                const value = String(tokens[field.key] || "#000000");
                return (
                  <label
                    key={field.key}
                    className="flex items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 py-2 cursor-pointer hover:border-[var(--primary)]/60"
                  >
                    <input
                      type="color"
                      value={value}
                      onChange={(e) =>
                        updateModeTokens(editingMode, {
                          [field.key]: e.target.value,
                        })
                      }
                      className="h-7 w-7 rounded-lg border-0 bg-transparent p-0 cursor-pointer shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold truncate">
                        {field.label}
                      </p>
                      <p className="text-[10px] font-mono opacity-65 uppercase">
                        {value}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>

            {/* Background Artwork Selector + Custom Upload */}
            <div className="space-y-3 pt-2 border-t border-[var(--border)]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-bold uppercase tracking-wider opacity-80">
                  Ambient Theme Background Image
                </p>
                <div className="flex items-center gap-2 text-xs">
                  <span className="opacity-70">Image Opacity:</span>
                  <input
                    type="range"
                    min={0}
                    max={85}
                    value={Math.round((tokens.backdropOpacity ?? 0.35) * 100)}
                    onChange={(e) =>
                      updateModeTokens(editingMode, {
                        backdropOpacity: Number(e.target.value) / 100,
                      })
                    }
                    className="w-24 accent-[var(--primary)] cursor-pointer"
                  />
                  <span className="font-mono w-9 text-right">
                    {Math.round((tokens.backdropOpacity ?? 0.35) * 100)}%
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    updateModeTokens(editingMode, { backdropImage: "" })
                  }
                  className={cn(
                    "h-12 px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-all",
                    !tokens.backdropImage
                      ? "border-[var(--primary)] ring-2 ring-[var(--primary)] bg-[var(--card)]"
                      : "border-[var(--border)] bg-[var(--card)] opacity-75 hover:opacity-100"
                  )}
                >
                  None (Solid)
                </button>
                {ALL_THEME_PRESETS.map((p) => {
                  const active = tokens.backdropImage === p.backdropImage;
                  return (
                    <button
                      key={`bg-${p.id}`}
                      type="button"
                      onClick={() =>
                        updateModeTokens(editingMode, {
                          backdropImage: p.backdropImage,
                        })
                      }
                      title={`${p.name} backdrop artwork`}
                      className={cn(
                        "relative h-12 w-20 rounded-xl border overflow-hidden cursor-pointer transition-all",
                        active
                          ? "border-[var(--primary)] ring-2 ring-[var(--primary)]"
                          : "border-[var(--border)] opacity-80 hover:opacity-100"
                      )}
                      style={{ backgroundColor: p.tokens.background }}
                    >
                      <img
                        src={p.backdropImage}
                        alt={`${p.name} background texture`}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute inset-x-0 bottom-0 bg-black/55 text-[9px] text-white px-1 py-0.5 truncate">
                        {p.name.split(" ")[0]}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <input
                  type="url"
                  value={tokens.backdropImage || ""}
                  onChange={(e) =>
                    updateModeTokens(editingMode, {
                      backdropImage: e.target.value,
                    })
                  }
                  placeholder="Or paste custom theme background image URL (https://... or /themes/...)"
                  className="flex-1 h-9 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--primary)]"
                />
                <label className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-xl border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--muted)] text-xs font-semibold cursor-pointer shrink-0">
                  <Upload className="h-3.5 w-3.5" />
                  Upload Custom Image
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleCustomBgFile}
                    className="hidden"
                  />
                </label>
              </div>
              {uploadError && (
                <p className="text-xs text-rose-500">{uploadError}</p>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-t border-[var(--border)] bg-[var(--muted)]/50">
          <p className="text-xs opacity-75">
            Active: <span className="font-bold">{editingMode === "dark" ? "Dark Mode" : "Light Mode"}</span> — changes apply live across all pages and portals.
          </p>
          <Button type="button" size="sm" onClick={() => setStudioOpen(false)}>
            Done
          </Button>
        </div>
      </div>
    </div>
  );
}
