"use client";

import React, { useState } from "react";
import { Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import type { StudentOAuthProvider } from "@/lib/auth/student-oauth";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.09.73-2.48 1.16-4.22 1.16-3.24 0-5.99-2.19-6.97-5.14H1.03v3.14C3.04 21.14 7.21 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.03 14.01A7.18 7.18 0 0 1 4.65 12c0-.7.13-1.38.38-2.01V6.85H1.03A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.03 5.15l4-3.14z"
      />
      <path
        fill="#EA4335"
        d="M12 4.85c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.04 2.86 1.03 6.85l4 3.14C6.01 7.04 8.76 4.85 12 4.85z"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-4 w-4 shrink-0 fill-current"
      aria-hidden="true"
    >
      <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.91c.58.11.79-.25.79-.55v-2.15c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.68 0-1.25.45-2.28 1.19-3.08-.12-.29-.52-1.46.11-3.04 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.58.23 2.75.11 3.04.74.8 1.19 1.83 1.19 3.08 0 4.41-2.69 5.39-5.26 5.67.42.36.79 1.07.79 2.16v3.2c0 .31.21.67.8.55A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
    </svg>
  );
}

function MicrosoftIcon() {
  return (
    <svg viewBox="0 0 23 23" className="h-4 w-4 shrink-0" aria-hidden="true">
      <rect x="1" y="1" width="10" height="10" fill="#F25022" />
      <rect x="12" y="1" width="10" height="10" fill="#7FBA00" />
      <rect x="1" y="12" width="10" height="10" fill="#00A4EF" />
      <rect x="12" y="12" width="10" height="10" fill="#FFB900" />
    </svg>
  );
}

const PROVIDERS: Array<{
  id: StudentOAuthProvider;
  supabaseProvider: "google" | "github" | "azure";
  label: string;
  icon: React.ReactNode;
}> = [
  {
    id: "google",
    supabaseProvider: "google",
    label: "Google",
    icon: <GoogleIcon />,
  },
  {
    id: "github",
    supabaseProvider: "github",
    label: "GitHub",
    icon: <GitHubIcon />,
  },
  {
    id: "microsoft",
    supabaseProvider: "azure",
    label: "Microsoft",
    icon: <MicrosoftIcon />,
  },
];

export function StudentSocialAuthButtons({
  mode = "login",
  nextUrl,
}: {
  mode?: "login" | "signup";
  nextUrl?: string;
}) {
  const { toast } = useToast();
  const [busyProvider, setBusyProvider] = useState<StudentOAuthProvider | null>(null);
  const [setupGuide, setSetupGuide] = useState<{
    providerLabel: string;
    callbackUrl: string;
  } | null>(null);

  const startOAuth = async (p: (typeof PROVIDERS)[number]) => {
    setSetupGuide(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      toast({
        type: "error",
        title: "Social Login Not Configured",
        description:
          "Supabase Auth URL & Anon Key are required for Google, GitHub, and Microsoft sign-in.",
      });
      return;
    }

    setBusyProvider(p.id);
    try {
      const statusRes = await fetch("/api/auth/oauth/student", {
        cache: "no-store",
      }).catch(() => null);
      if (statusRes?.ok) {
        const statusData = (await statusRes.json()) as {
          supabaseCallbackUrl?: string | null;
          providers?: Record<StudentOAuthProvider, boolean | null>;
        };
        if (statusData.providers?.[p.id] === false) {
          const cb =
            statusData.supabaseCallbackUrl ||
            "https://<your-project>.supabase.co/auth/v1/callback";
          setSetupGuide({
            providerLabel: p.id === "microsoft" ? "Azure (Microsoft)" : p.label,
            callbackUrl: cb,
          });
          toast({
            type: "error",
            title: `${p.label} OAuth Not Connected Yet`,
            description: `Enable ${
              p.id === "microsoft" ? "Azure" : p.label
            } in Supabase Auth Providers with Client ID & Secret first.`,
          });
          setBusyProvider(null);
          return;
        }
      }

      const origin = window.location.origin;
      const callbackParams = new URLSearchParams({ provider: p.id });
      if (nextUrl && nextUrl.startsWith("/")) {
        callbackParams.set("next", nextUrl);
      }
      const { error } = await supabase.auth.signInWithOAuth({
        provider: p.supabaseProvider,
        options: {
          redirectTo: `${origin}/auth/callback?${callbackParams.toString()}`,
          scopes: p.id === "microsoft" ? "email profile openid" : undefined,
        },
      });
      if (error) {
        throw error;
      }
    } catch (err) {
      toast({
        type: "error",
        title: `${p.label} Sign-In Failed`,
        description:
          err instanceof Error
            ? err.message
            : `Unable to start ${p.label} OAuth. Ensure ${p.label} provider is enabled in Supabase Auth.`,
      });
      setBusyProvider(null);
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="relative flex items-center justify-center">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-slate-200 dark:border-slate-800" />
        </div>
        <span className="relative bg-[var(--card)] px-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          {mode === "signup"
            ? "Or Sign Up as Student with"
            : "Or Continue as Student with"}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        {PROVIDERS.map((p) => {
          const isBusy = busyProvider === p.id;
          return (
            <button
              key={p.id}
              type="button"
              disabled={busyProvider !== null}
              onClick={() => void startOAuth(p)}
              aria-label={`${mode === "signup" ? "Sign up" : "Sign in"} with ${p.label} (Students Only)`}
              title={`Continue with ${p.label} (Student Accounts Only)`}
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-violet-400 dark:hover:border-cyan-500 px-3 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-100 shadow-xs transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isBusy ? (
                <Loader2 className="h-4 w-4 animate-spin text-violet-600" />
              ) : (
                p.icon
              )}
              <span>{p.label}</span>
            </button>
          );
        })}
      </div>

      {setupGuide && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/80 dark:bg-amber-950/30 p-3 text-[11px] text-amber-900 dark:text-amber-200 space-y-1">
          <p className="font-bold">
            Connect {setupGuide.providerLabel} in Supabase Auth Providers
          </p>
          <p>
            Supabase currently reports <strong>{setupGuide.providerLabel}</strong> as disabled.
            Enable it in Supabase Dashboard &rarr; Authentication &rarr; Providers using this
            Callback URI:
          </p>
          <p className="font-mono break-all bg-white/70 dark:bg-slate-900/70 rounded px-2 py-1 select-all">
            {setupGuide.callbackUrl}
          </p>
        </div>
      )}
    </div>
  );
}
