import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { AuthError, requireUser } from "@/lib/auth/session";

const VIDEO_EXTENSIONS: Record<string, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
  "video/ogg": "ogg",
  "video/x-m4v": "m4v",
};

const DOC_EXTENSIONS: Record<string, string> = {
  "application/pdf": "pdf",
  "text/plain": "txt",
  "text/csv": "csv",
  "application/zip": "zip",
  "application/x-zip-compressed": "zip",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
  "application/vnd.ms-powerpoint": "ppt",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "pptx",
};

const MAX_VIDEO_BYTES = 100 * 1024 * 1024; // 100 MB
const MAX_DOC_BYTES = 50 * 1024 * 1024; // 50 MB

function resolveMediaMeta(
  contentType: string,
  fileName: string
): { ext: string; folder: "videos" | "files"; maxBytes: number } | null {
  const lower = fileName.toLowerCase();
  const vExt =
    VIDEO_EXTENSIONS[contentType] ||
    lower.match(/\.(mp4|webm|mov|m4v|ogg)$/)?.[1];
  if (vExt) {
    return { ext: vExt, folder: "videos", maxBytes: MAX_VIDEO_BYTES };
  }
  const dExt =
    DOC_EXTENSIONS[contentType] ||
    lower.match(/\.(pdf|txt|csv|zip|doc|docx|ppt|pptx)$/)?.[1];
  if (dExt) {
    return { ext: dExt, folder: "files", maxBytes: MAX_DOC_BYTES };
  }
  return null;
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const body = (await req.json()) as {
      fileName?: string;
      contentType?: string;
      size?: number;
    };

    const rawName = body.fileName || "lecture.mp4";
    const contentType = body.contentType || "video/mp4";
    const size = Number(body.size || 0);

    const meta = resolveMediaMeta(contentType, rawName);
    if (!meta) {
      return NextResponse.json(
        { error: "Unsupported format. Use MP4, WebM, MOV, M4V, OGG, or PDF/DOCX/PPTX/ZIP." },
        { status: 400 }
      );
    }

    if (size > meta.maxBytes) {
      const mb = Math.round(meta.maxBytes / (1024 * 1024));
      return NextResponse.json(
        { error: `File size must be ${mb} MB or smaller.` },
        { status: 400 }
      );
    }

    const generatedName = `${user.id.slice(0, 8)}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${meta.ext}`;

    if (
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
    ) {
      const supabase = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL,
        process.env.SUPABASE_SERVICE_ROLE_KEY,
        { auth: { autoRefreshToken: false, persistSession: false } }
      );
      const bucket = "grindit-up-media";
      const { data: buckets, error: listErr } = await supabase.storage.listBuckets();
      if (listErr) {
        return NextResponse.json(
          { error: `Storage bucket check failed: ${listErr.message}` },
          { status: 500 }
        );
      }

      if (!buckets?.some((b) => b.name === bucket)) {
        const { error: createErr } = await supabase.storage.createBucket(bucket, {
          public: true,
          fileSizeLimit: MAX_VIDEO_BYTES,
        });
        if (createErr) {
          return NextResponse.json(
            { error: `Could not create media bucket: ${createErr.message}` },
            { status: 500 }
          );
        }
      } else {
        await supabase.storage.updateBucket(bucket, {
          public: true,
          fileSizeLimit: MAX_VIDEO_BYTES,
        });
      }

      const storagePath = `${meta.folder}/${generatedName}`;
      const { data: signed, error: signErr } = await supabase.storage
        .from(bucket)
        .createSignedUploadUrl(storagePath, { upsert: true });

      if (signErr || !signed?.token) {
        return NextResponse.json(
          { error: signErr?.message || "Failed to generate signed upload URL." },
          { status: 500 }
        );
      }

      const { data: pub } = supabase.storage
        .from(bucket)
        .getPublicUrl(storagePath);

      return NextResponse.json({
        mode: "signed",
        bucket,
        path: signed.path,
        token: signed.token,
        signedUrl: signed.signedUrl,
        publicUrl: pub.publicUrl,
        supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
        supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "",
      });
    }

    if (process.env.VERCEL === "1") {
      return NextResponse.json(
        {
          error:
            "Video & large file uploads require NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      mode: "direct",
      uploadUrl: "/api/upload",
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Signed media upload prep error:", err);
    return NextResponse.json(
      { error: "Failed to prepare upload" },
      { status: 500 }
    );
  }
}
