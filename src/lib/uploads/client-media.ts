"use client";

import { createClient } from "@supabase/supabase-js";

async function safeReadJson(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    if (res.status === 413) {
      return {
        error: "File exceeds direct serverless limit (4.5 MB). Configure Supabase Storage for direct browser upload.",
      };
    }
    return { error: text.slice(0, 180) };
  }
}

function isVideoFile(file: File): boolean {
  return (
    file.type.startsWith("video/") ||
    /\.(mp4|webm|mov|m4v|ogg)$/i.test(file.name)
  );
}

export async function uploadMediaAsset(file: File): Promise<string> {
  const useSignedPrep = isVideoFile(file) || file.size > 4 * 1024 * 1024;

  if (useSignedPrep) {
    const prepRes = await fetch("/api/upload/video-signed", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fileName: file.name,
        contentType: file.type || (isVideoFile(file) ? "video/mp4" : "application/octet-stream"),
        size: file.size,
      }),
    });
    const prep = await safeReadJson(prepRes);
    if (!prepRes.ok) {
      throw new Error(String(prep.error || "Failed to prepare media upload"));
    }

    if (prep.mode === "signed") {
      const supabaseUrl = String(
        prep.supabaseUrl || process.env.NEXT_PUBLIC_SUPABASE_URL || ""
      );
      const supabaseAnonKey = String(
        prep.supabaseAnonKey || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ""
      );

      if (supabaseUrl && supabaseAnonKey && prep.bucket && prep.path && prep.token) {
        const supabase = createClient(supabaseUrl, supabaseAnonKey, {
          auth: { autoRefreshToken: false, persistSession: false },
        });
        const { error: upErr } = await supabase.storage
          .from(String(prep.bucket))
          .uploadToSignedUrl(String(prep.path), String(prep.token), file, {
            contentType: file.type || "video/mp4",
          });
        if (upErr) {
          throw new Error(upErr.message || "Direct cloud storage upload failed");
        }
        return String(prep.publicUrl);
      }

      if (prep.signedUrl) {
        const fd = new FormData();
        fd.append("cacheControl", "3600");
        fd.append("", file);
        const putRes = await fetch(String(prep.signedUrl), {
          method: "PUT",
          headers: { "x-upsert": "true" },
          body: fd,
        });
        if (!putRes.ok) {
          const putJson = await safeReadJson(putRes);
          throw new Error(
            String(putJson.message || putJson.error || `Storage upload failed (${putRes.status})`)
          );
        }
        return String(prep.publicUrl);
      }
    }
  }

  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch("/api/upload", {
    method: "POST",
    body: formData,
  });
  const data = await safeReadJson(res);
  if (!res.ok) {
    throw new Error(String(data.error || `Upload failed (${res.status})`));
  }
  return String(data.url || "");
}
