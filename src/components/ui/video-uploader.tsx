"use client";

import React, { useRef, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { Globe, Loader2, Trash2, Upload, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

interface VideoUploaderProps {
  label?: string;
  value: string;
  onChange: (url: string) => void;
  placeholder?: string;
  isLiveSession?: boolean;
}

export function isDirectVideoUrl(url: string): boolean {
  const lower = url.trim().toLowerCase();
  return (
    /\.(mp4|webm|mov|m4v|ogg)(\?.*)?$/.test(lower) ||
    lower.includes("/api/uploads/") ||
    lower.includes("/storage/v1/object/public/")
  );
}

export function VideoUploader({
  label = "Lecture Video / Session Link",
  value,
  onChange,
  placeholder = "Video / Live Link (https://...)",
  isLiveSession = false,
}: VideoUploaderProps) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<"local" | "url">(isLiveSession ? "url" : "local");
  const [uploading, setUploading] = useState(false);
  const [fileLabel, setFileLabel] = useState<string>("");

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setFileLabel(`${file.name} (${(file.size / (1024 * 1024)).toFixed(1)} MB)`);
    try {
      const prepRes = await fetch("/api/upload/video-signed", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: file.name,
          contentType: file.type,
          size: file.size,
        }),
      });
      const prep = await prepRes.json();
      if (!prepRes.ok) {
        throw new Error(prep.error || "Failed to prepare video upload");
      }

      if (
        prep.mode === "signed" &&
        process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
      ) {
        const supabase = createClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL,
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
          { auth: { autoRefreshToken: false, persistSession: false } }
        );
        const { error: upErr } = await supabase.storage
          .from(prep.bucket)
          .uploadToSignedUrl(prep.path, prep.token, file, {
            contentType: file.type || "video/mp4",
          });
        if (upErr) {
          throw new Error(upErr.message || "Supabase video upload failed");
        }
        onChange(prep.publicUrl);
      } else {
        const formData = new FormData();
        formData.append("file", file);
        const res = await fetch(prep.uploadUrl || "/api/upload", {
          method: "POST",
          body: formData,
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Video upload failed");
        onChange(data.url);
      }

      toast({
        type: "success",
        title: "Video Uploaded",
        description: "Click Publish Lecture to save this video session.",
      });
    } catch (err) {
      toast({
        type: "error",
        title: "Video Upload Error",
        description:
          err instanceof Error ? err.message : "Could not upload video",
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold">{label}</label>
        <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => setMode("local")}
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2 py-1 cursor-pointer",
              mode === "local"
                ? "bg-white dark:bg-slate-900 text-violet-700 dark:text-cyan-400 shadow-xs"
                : "text-slate-500"
            )}
          >
            <Upload className="h-3 w-3" /> Local Video
          </button>
          <button
            type="button"
            onClick={() => setMode("url")}
            className={cn(
              "inline-flex items-center gap-1 rounded-md px-2 py-1 cursor-pointer",
              mode === "url"
                ? "bg-white dark:bg-slate-900 text-violet-700 dark:text-cyan-400 shadow-xs"
                : "text-slate-500"
            )}
          >
            <Globe className="h-3 w-3" /> Video / Live Link
          </button>
        </div>
      </div>

      {mode === "local" ? (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime,video/ogg,video/x-m4v,.mp4,.webm,.mov,.m4v,.ogg"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploading ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Uploading Video...
                </>
              ) : (
                <>
                  <Video className="h-3.5 w-3.5" />
                  {value ? "Replace Video from PC" : "Upload Video from PC"}
                </>
              )}
            </Button>
            {value && !uploading && (
              <button
                type="button"
                onClick={() => {
                  onChange("");
                  setFileLabel("");
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
                Remove
              </button>
            )}
          </div>
          <p className="text-[11px] text-slate-500">
            {fileLabel
              ? `Selected: ${fileLabel}`
              : "MP4, WebM, MOV, M4V, or OGG (up to 50 MB)."}
          </p>
        </div>
      ) : (
        <Input
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}

      {value && isDirectVideoUrl(value) && (
        <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-black">
          <video controls src={value} className="w-full max-h-44" />
        </div>
      )}
    </div>
  );
}
