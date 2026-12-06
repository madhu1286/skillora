import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit";
import { revalidatePublicPages } from "@/lib/cache";

export async function PUT(req: NextRequest) {
  try {
    const admin = await requireRole(["admin"]);
    const body = await req.json();
    const { sectionKey, content } = body;

    if (!sectionKey || content === undefined) {
      return NextResponse.json(
        { error: "sectionKey and content are required" },
        { status: 400 }
      );
    }

    await query(
      `INSERT INTO homepage_content (section_key, content, updated_by, updated_at)
       VALUES ($1, $2::jsonb, $3, NOW())
       ON CONFLICT (section_key)
       DO UPDATE SET content = EXCLUDED.content, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
      [sectionKey, JSON.stringify(content), admin.id]
    );

    await logAudit({
      actorId: admin.id,
      actorRole: admin.role,
      action: "HOMEPAGE_CMS_UPDATED",
      entityType: "homepage_content",
      entityId: sectionKey,
    });

    revalidatePublicPages();

    return NextResponse.json({ message: `Updated ${sectionKey} content` });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update CMS content" }, { status: 500 });
  }
}
