import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { AuthError, requireRole } from "@/lib/auth/session";
import { slugify } from "@/lib/utils";
import { revalidatePublicPages } from "@/lib/cache";

export async function POST(req: NextRequest) {
  try {
    const admin = await requireRole(["admin", "staff"]);
    const body = await req.json();
    const {
      title,
      description,
      speakerName,
      speakerRole,
      workshopDate,
      durationMinutes,
      mode,
      seatLimit,
      feeAmount,
      meetingLink,
    } = body;

    if (!title || !speakerName || !workshopDate) {
      return NextResponse.json({ error: "Missing workshop fields" }, { status: 400 });
    }

    const slug = `${slugify(title)}-${Date.now().toString(36).slice(-4)}`;
    const row = await queryOne<{ id: string }>(
      `INSERT INTO workshops (
         title, slug, description, speaker_name, speaker_role, workshop_date,
         duration_minutes, mode, seat_limit, fee_amount, meeting_link, created_by
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING id`,
      [
        title,
        slug,
        description || title,
        speakerName,
        speakerRole || "Industry Speaker",
        workshopDate,
        Number(durationMinutes || 120),
        mode || "online",
        Number(seatLimit || 100),
        Number(feeAmount || 0),
        meetingLink || "https://meet.grinditup.edu/workshop-live",
        admin.id,
      ]
    );

    revalidatePublicPages();

    return NextResponse.json({ id: row!.id, message: "Workshop created" }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to create workshop" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requireRole(["admin", "staff"]);
    const body = await req.json();
    const { workshopId, status } = body;
    await query(`UPDATE workshops SET status = $1 WHERE id = $2`, [status, workshopId]);
    return NextResponse.json({ message: "Workshop updated" });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update workshop" }, { status: 500 });
  }
}
