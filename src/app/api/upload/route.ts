import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { AuthError, requireUser } from "@/lib/auth/session";

const IMAGE_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
};

const VIDEO_TYPES: Record<string, string> = {
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/quicktime": "mov",
  "video/ogg": "ogg",
  "video/x-m4v": "m4v",
};

const DOC_TYPES: Record<string, string> = {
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

const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB
const MAX_VIDEO_BYTES = 100 * 1024 * 1024; // 100 MB
const MAX_DOC_BYTES = 50 * 1024 * 1024; // 50 MB

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "File is required" }, { status: 400 });
    }

    const imgExt = IMAGE_TYPES[file.type];
    const vidExt =
      VIDEO_TYPES[file.type] ||
      file.name.toLowerCase().match(/\.(mp4|webm|mov|m4v|ogg)$/)?.[1];
    const docExt =
      DOC_TYPES[file.type] ||
      file.name.toLowerCase().match(/\.(pdf|txt|csv|zip|doc|docx|ppt|pptx)$/)?.[1];
    const isVideo = Boolean(!imgExt && vidExt);
    const isDoc = Boolean(!imgExt && !vidExt && docExt);
    const ext = imgExt || vidExt || docExt;

    if (!ext) {
      return NextResponse.json(
        {
          error:
            "Unsupported file format. Upload images, videos (MP4/WebM/MOV), or documents (PDF/DOCX/PPTX/TXT/ZIP).",
        },
        { status: 400 }
      );
    }

    const maxBytes = isVideo ? MAX_VIDEO_BYTES : isDoc ? MAX_DOC_BYTES : MAX_IMAGE_BYTES;
    if (file.size > maxBytes) {
      return NextResponse.json(
        {
          error: isVideo
            ? "Video size must be 50 MB or smaller."
            : isDoc
            ? "File size must be 10 MB or smaller."
            : "Image size must be 4 MB or smaller.",
        },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const fileName = `${user.id.slice(0, 8)}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;

    // Try Supabase Storage first when credentials are configured
    if (
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
    ) {
      try {
        const supabase = createClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL,
          process.env.SUPABASE_SERVICE_ROLE_KEY,
          { auth: { autoRefreshToken: false, persistSession: false } }
        );
        const bucket = "grindit-up-media";
        const { data: buckets } = await supabase.storage.listBuckets();
        if (!buckets?.some((b) => b.name === bucket)) {
          await supabase.storage.createBucket(bucket, {
            public: true,
            fileSizeLimit: MAX_VIDEO_BYTES,
          });
        }

        const folder = isVideo ? "videos" : isDoc ? "files" : "images";
        const storagePath = `${folder}/${fileName}`;
        const { error: upErr } = await supabase.storage
          .from(bucket)
          .upload(storagePath, buffer, {
            contentType:
              file.type ||
              (isVideo
                ? "video/mp4"
                : isDoc
                ? "application/octet-stream"
                : "image/png"),
            upsert: true,
          });

        if (!upErr) {
          const { data: pub } = supabase.storage
            .from(bucket)
            .getPublicUrl(storagePath);
          if (pub?.publicUrl) {
            return NextResponse.json({ url: pub.publicUrl, storage: "supabase" });
          }
        }
      } catch {
        // Fallback to local persistent disk storage below
      }
    }

    if (process.env.VERCEL === "1") {
      return NextResponse.json(
        {
          error:
            "Supabase Storage upload failed. Check NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel.",
        },
        { status: 500 }
      );
    }

    const uploadDir = path.join(process.cwd(), "storage", "uploads");
    fs.mkdirSync(uploadDir, { recursive: true });
    fs.writeFileSync(path.join(uploadDir, fileName), buffer);

    return NextResponse.json({
      url: `/api/uploads/${fileName}`,
      storage: "local",
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("File upload error:", err);
    return NextResponse.json({ error: "File upload failed" }, { status: 500 });
  }
}
