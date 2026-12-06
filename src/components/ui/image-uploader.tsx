"use client";

import React, { useRef, useState } from "react";
import { Globe, ImageIcon, Loader2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

interface ImageUploaderProps {
  label?: string;
  value: string;
  onChange: (url: string) => void;
  fallbackSeed?: string;
  rounded?: "full" | "xl";
}

export function ImageUploader({
  label = "Profile Image",
  value,
  onChange,
  fallbackSeed = "Grindit Up",
  rounded = "full",
}: ImageUploaderProps) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<"local" | "url">("local");
  const [uploading, setUploading] = useState(false);

  const previewUrl =
    value?.trim() ||
    `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(fallbackSeed)}`;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      onChange(data.url);
      toast({
        type: "success",
        title: "Image Uploaded",
        description: "Preview updated. Click Save to apply.",
      });
    } catch (err) {
      toast({
        type: "error",
        title: "Upload Error",
        description: err instanceof Error ? err.message : "Could not upload image",
      });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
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
            <Upload className="h-3 w-3" /> Local Upload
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
            <Globe className="h-3 w-3" /> From Internet
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3">
        <img
          src={previewUrl}
          alt={label}
          className={cn(
            "h-14 w-14 object-cover border border-slate-200 dark:border-slate-700 shrink-0 bg-white",
            rounded === "full" ? "rounded-full" : "rounded-xl"
          )}
        />

        {mode === "local" ? (
          <div className="flex-1 flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
              onChange={handleFileChange}
              className="hidden"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ImageIcon className="h-3.5 w-3.5" />
              )}
              {uploading ? "Uploading..." : "Choose Image from Device"}
            </Button>
            {value && (
              <button
                type="button"
                onClick={() => onChange("")}
                className="text-[11px] text-slate-500 hover:text-rose-500 underline cursor-pointer"
              >
                Reset
              </button>
            )}
            <p className="w-full text-[11px] text-slate-400">
              PNG, JPG, WEBP, GIF, or SVG up to 4 MB.
            </p>
          </div>
        ) : (
          <div className="flex-1 space-y-1">
            <Input
              placeholder="Paste image URL from internet (https://...)"
              value={value}
              onChange={(e) => onChange(e.target.value)}
            />
            <p className="text-[11px] text-slate-400">
              Paste any direct image link or switch to Local Upload.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
