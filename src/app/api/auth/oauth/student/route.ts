import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseAdminClient, getSupabaseAnonClient } from "@/lib/supabase";
import { setSessionCookie, signSessionToken } from "@/lib/auth/session";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  findOrCreateOAuthStudent,
  OAuthStudentError,
  type StudentOAuthProvider,
} from "@/lib/auth/student-oauth";

const oauthSchema = z.object({
  accessToken: z.string().min(10, "Missing OAuth session token"),
  provider: z.enum(["google", "github", "microsoft"]).default("google"),
});

export async function GET() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!supabaseUrl || !anonKey) {
    return NextResponse.json({
      configured: false,
      supabaseCallbackUrl: null,
      providers: { google: false, github: false, microsoft: false },
    });
  }

  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/settings`, {
      headers: { apikey: anonKey },
      cache: "no-store",
    });
    if (!res.ok) {
      throw new Error(`Supabase settings returned ${res.status}`);
    }
    const settings = (await res.json()) as {
      external?: Record<string, boolean>;
    };
    const ext = settings.external || {};
    return NextResponse.json({
      configured: true,
      supabaseCallbackUrl: `${supabaseUrl}/auth/v1/callback`,
      providers: {
        google: Boolean(ext.google),
        github: Boolean(ext.github),
        microsoft: Boolean(ext.azure),
      },
    });
  } catch {
    return NextResponse.json({
      configured: true,
      supabaseCallbackUrl: `${supabaseUrl}/auth/v1/callback`,
      providers: { google: null, github: null, microsoft: null },
    });
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = checkRateLimit(`oauth-student:${ip}`, 30, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many sign-in attempts. Please wait a minute." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = oauthSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid OAuth payload" },
        { status: 400 }
      );
    }

    const verifier = getSupabaseAdminClient() || getSupabaseAnonClient();
    if (!verifier) {
      return NextResponse.json(
        { error: "Supabase OAuth is not configured on the server." },
        { status: 503 }
      );
    }

    const { data, error } = await verifier.auth.getUser(parsed.data.accessToken);
    if (error || !data?.user?.email) {
      return NextResponse.json(
        { error: error?.message || "Invalid or expired OAuth token." },
        { status: 401 }
      );
    }

    const meta = (data.user.user_metadata || {}) as Record<string, unknown>;
    const fullName =
      (typeof meta.full_name === "string" && meta.full_name) ||
      (typeof meta.name === "string" && meta.name) ||
      (typeof meta.user_name === "string" && meta.user_name) ||
      null;
    const avatarUrl =
      (typeof meta.avatar_url === "string" && meta.avatar_url) ||
      (typeof meta.picture === "string" && meta.picture) ||
      null;

    const appProvider = String(data.user.app_metadata?.provider || "");
    const resolvedProvider: StudentOAuthProvider =
      appProvider === "github"
        ? "github"
        : appProvider === "azure"
        ? "microsoft"
        : parsed.data.provider;

    const { user, isNewUser } = await findOrCreateOAuthStudent({
      email: data.user.email,
      fullName,
      avatarUrl,
      provider: resolvedProvider,
    });

    const token = await signSessionToken({
      userId: user.id,
      role: "student",
      email: user.email,
    });
    await setSessionCookie(token);

    return NextResponse.json({
      user,
      isNewUser,
      redirectTo: "/student",
    });
  } catch (err) {
    if (err instanceof OAuthStudentError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[oauth/student] POST error:", err);
    return NextResponse.json(
      { error: "Unable to complete Student social authentication." },
      { status: 500 }
    );
  }
}
