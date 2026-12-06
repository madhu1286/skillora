import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const row = await queryOne<{ content: unknown }>(
      `SELECT content FROM homepage_content WHERE section_key = 'appearance'`
    );
    return NextResponse.json(
      { config: row?.content ?? null },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("Failed to fetch site appearance:", err);
    return NextResponse.json({ config: null });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const admin = await requireRole(["admin"]);
    const body = (await req.json()) as { config?: unknown };

    if (!body.config || typeof body.config !== "object") {
      return NextResponse.json(
        { error: "Valid appearance configuration is required" },
        { status: 400 }
      );
    }

    await query(
      `INSERT INTO homepage_content (section_key, content, updated_by, updated_at)
       VALUES ('appearance', $1::jsonb, $2, NOW())
       ON CONFLICT (section_key)
       DO UPDATE SET content = EXCLUDED.content, updated_by = EXCLUDED.updated_by, updated_at = NOW()`,
      [JSON.stringify(body.config), admin.id]
    );

    await logAudit({
      actorId: admin.id,
      actorRole: admin.role,
      action: "SITE_APPEARANCE_UPDATED",
      entityType: "homepage_content",
      entityId: "appearance",
    });

    return NextResponse.json({
      message: "Theme & font settings saved for all users.",
      config: body.config,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("Failed to save site appearance:", err);
    return NextResponse.json(
      { error: "Failed to save site appearance" },
      { status: 500 }
    );
  }
}
