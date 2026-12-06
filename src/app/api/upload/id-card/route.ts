import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { checkRateLimit } from "@/lib/security/rate-limit";

const ALLOWED_ID_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

const MAX_BYTES = 4 * 1024 * 1024; // 4 MB

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = checkRateLimit(`idcard:${ip}`, 15, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many uploads. Please wait a minute and try again." },
        { status: 429 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Institution ID card file is required." },
        { status: 400 }
      );
    }

    const ext =
      ALLOWED_ID_TYPES[file.type] ||
      file.name.toLowerCase().match(/\.(jpg|jpeg|png|webp|pdf)$/)?.[1]?.replace("jpeg", "jpg");

    if (!ext) {
      return NextResponse.json(
        { error: "Unsupported format. Upload PNG, JPG, WEBP, or PDF." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Institution ID card must be 4 MB or smaller." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const fileName = `idcard-${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;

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
          await supabase.storage.createBucket(bucket, { public: true });
        }

        const storagePath = `id-cards/${fileName}`;
        const { error: upErr } = await supabase.storage
          .from(bucket)
          .upload(storagePath, buffer, {
            contentType:
              file.type || (ext === "pdf" ? "application/pdf" : `image/${ext}`),
            upsert: true,
          });

        if (!upErr) {
          const { data: pub } = supabase.storage
            .from(bucket)
            .getPublicUrl(storagePath);
          if (pub?.publicUrl) {
            return NextResponse.json({
              url: pub.publicUrl,
              storage: "supabase",
              isPdf: ext === "pdf",
            });
          }
        }
      } catch {
        // Fallback to local persistent storage below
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
      isPdf: ext === "pdf",
    });
  } catch (err) {
    console.error("ID card upload error:", err);
    return NextResponse.json(
      { error: "Failed to upload Institution ID card." },
      { status: 500 }
    );
  }
}
