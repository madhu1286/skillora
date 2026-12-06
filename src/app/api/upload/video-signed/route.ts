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

const MAX_VIDEO_BYTES = 50 * 1024 * 1024; // 50 MB

function resolveVideoExt(contentType: string, fileName: string): string | null {
  if (VIDEO_EXTENSIONS[contentType]) return VIDEO_EXTENSIONS[contentType];
  const extMatch = fileName.toLowerCase().match(/\.(mp4|webm|mov|m4v|ogg)$/);
  return extMatch ? extMatch[1] : null;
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

    const ext = resolveVideoExt(contentType, rawName);
    if (!ext) {
      return NextResponse.json(
        { error: "Unsupported video format. Use MP4, WebM, MOV, M4V, or OGG." },
        { status: 400 }
      );
    }

    if (size > MAX_VIDEO_BYTES) {
      return NextResponse.json(
        { error: "Video size must be 50 MB or smaller." },
        { status: 400 }
      );
    }

    const generatedName = `${user.id.slice(0, 8)}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}.${ext}`;

    if (
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
    ) {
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

      const storagePath = `videos/${generatedName}`;
      const { data: signed, error: signErr } = await supabase.storage
        .from(bucket)
        .createSignedUploadUrl(storagePath, { upsert: true });

      if (!signErr && signed?.token) {
        const { data: pub } = supabase.storage
          .from(bucket)
          .getPublicUrl(storagePath);
        return NextResponse.json({
          mode: "signed",
          bucket,
          path: signed.path,
          token: signed.token,
          publicUrl: pub.publicUrl,
        });
      }
    }

    if (process.env.VERCEL === "1") {
      return NextResponse.json(
        {
          error:
            "Direct video upload requires Supabase Storage credentials in Vercel.",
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
    console.error("Signed video upload prep error:", err);
    return NextResponse.json(
      { error: "Failed to prepare video upload" },
      { status: 500 }
    );
  }
}
