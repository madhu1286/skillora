import { NextResponse } from "next/server";
import { ensureCollegeWorkshopColumns, query } from "@/lib/db";

export async function GET() {
  try {
    await ensureCollegeWorkshopColumns();
    const res = await query<{
      id: string;
      title: string;
      slug: string;
      workshop_date: string;
      days_count: number;
      days_label: string | null;
      schedule_details: string | null;
      members_going: string | null;
      venue_college: string | null;
      status: string;
    }>(
      `SELECT id, title, slug, workshop_date::text, days_count, days_label,
              schedule_details, members_going, venue_college, status
       FROM college_workshops
       WHERE is_published = TRUE AND status IN ('upcoming', 'live')
       ORDER BY workshop_date ASC`
    );

    return NextResponse.json({ workshops: res.rows });
  } catch (err) {
    console.error("[college-workshops] GET error:", err);
    return NextResponse.json({ error: "Failed to load college workshops" }, { status: 500 });
  }
}
