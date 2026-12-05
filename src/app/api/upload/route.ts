import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { AuthError, requireUser } from "@/lib/auth/session";

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
};

const MAX_BYTES = 4 * 1024 * 1024; // 4 MB

export async function POST(req: NextRequest) {
  try {
    const user = await requireUser();
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Image file is required" }, { status: 400 });
    }

    const ext = ALLOWED_TYPES[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Unsupported image format. Use PNG, JPG, WEBP, GIF, or SVG." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image size must be 4 MB or smaller." },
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
        const bucket = "skillora-media";
        const { data: buckets } = await supabase.storage.listBuckets();
        if (!buckets?.some((b) => b.name === bucket)) {
          await supabase.storage.createBucket(bucket, { public: true });
        }

        const storagePath = `images/${fileName}`;
        const { error: upErr } = await supabase.storage
          .from(bucket)
          .upload(storagePath, buffer, {
            contentType: file.type,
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
        { error: "Supabase Storage upload failed. Check NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel." },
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
    console.error("Image upload error:", err);
    return NextResponse.json({ error: "Image upload failed" }, { status: 500 });
  }
}
