import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { getAppUrl } from "@/lib/utils";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  if (!token) {
    return NextResponse.redirect(`${getAppUrl()}/login?verified=missing`);
  }

  const user = await queryOne<{ id: string }>(
    `SELECT id FROM users WHERE verification_token = $1`,
    [token]
  );
  if (!user) {
    return NextResponse.redirect(`${getAppUrl()}/login?verified=invalid`);
  }

  await query(
    `UPDATE users SET email_verified = TRUE, verification_token = NULL, updated_at = NOW() WHERE id = $1`,
    [user.id]
  );

  return NextResponse.redirect(`${getAppUrl()}/login?verified=success`);
}
