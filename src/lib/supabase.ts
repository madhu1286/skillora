import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export function isSupabaseAuthConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  );
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}

export function getSupabaseAnonClient(): SupabaseClient | null {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return null;
  }
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}

let browserClient: SupabaseClient | null = null;

export function getSupabaseBrowserClient(): SupabaseClient | null {
  if (typeof window === "undefined") return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  if (!browserClient) {
    browserClient = createClient(url, anonKey, {
      auth: {
        flowType: "pkce",
        detectSessionInUrl: true,
        persistSession: true,
        autoRefreshToken: true,
      },
    });
  }
  return browserClient;
}

export async function ensureSupabaseAuthUser(params: {
  email: string;
  fullName: string;
  role: string;
  password?: string;
}): Promise<string | null> {
  const admin = getSupabaseAdminClient();
  if (!admin) return null;

  try {
    const { data: listData } = await admin.auth.admin.listUsers({
      page: 1,
      perPage: 500,
    });
    const existing = listData?.users?.find(
      (u) => (u.email || "").toLowerCase() === params.email.toLowerCase()
    );
    if (existing) return existing.id;

    const { data } = await admin.auth.admin.createUser({
      email: params.email,
      password: params.password || `Temp#${Date.now()}Aa1`,
      email_confirm: true,
      user_metadata: { full_name: params.fullName, role: params.role },
      app_metadata: { role: params.role },
    });
    return data?.user?.id ?? null;
  } catch {
    return null;
  }
}

export async function syncSupabaseAuthPassword(
  email: string,
  newPassword: string
): Promise<void> {
  const admin = getSupabaseAdminClient();
  if (!admin) return;
  try {
    const { data: listData } = await admin.auth.admin.listUsers({
      page: 1,
      perPage: 500,
    });
    const existing = listData?.users?.find(
      (u) => (u.email || "").toLowerCase() === email.toLowerCase()
    );
    if (existing) {
      await admin.auth.admin.updateUserById(existing.id, {
        password: newPassword,
      });
    }
  } catch {
    // Non-blocking sync
  }
}
