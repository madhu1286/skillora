import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { user: null, enrolledCourseIds: [] },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }
  const enrRes = await query<{ course_id: string }>(
    `SELECT course_id FROM enrollments WHERE user_id = $1 AND status IN ('active', 'completed')`,
    [user.id]
  );
  return NextResponse.json(
    {
      user,
      enrolledCourseIds: enrRes.rows.map((r) => r.course_id),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
