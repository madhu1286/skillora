"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, Loader2 } from "lucide-react";
import { GrinditUpLogo } from "@/components/brand/GrinditUpLogo";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getSupabaseBrowserClient } from "@/lib/supabase";

function OAuthCallbackContent() {
  const router = useRouter();
  const params = useSearchParams();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const finishOAuth = async () => {
      const errParam = params.get("error_description") || params.get("error");
      if (errParam) {
        if (active) setErrorMsg(errParam);
        return;
      }

      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        if (active) setErrorMsg("Supabase OAuth client is not configured.");
        return;
      }

      const code = params.get("code");
      if (code) {
        const { error: exchangeErr } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeErr && active) {
          setErrorMsg(exchangeErr.message);
          return;
        }
      }

      const { data: sessionData, error: sessErr } = await supabase.auth.getSession();
      if (sessErr || !sessionData.session?.access_token) {
        if (active) {
          setErrorMsg(
            sessErr?.message ||
              "Could not read verified OAuth session. Please try signing in again."
          );
        }
        return;
      }

      const rawProvider = params.get("provider") || "google";
      const provider =
        rawProvider === "github" || rawProvider === "microsoft" ? rawProvider : "google";

      const res = await fetch("/api/auth/oauth/student", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accessToken: sessionData.session.access_token,
          provider,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (active) setErrorMsg(data.error || "Unable to complete Student login.");
        return;
      }

      window.dispatchEvent(new Event("grindit-up-auth-changed"));
      const nextUrl = params.get("next");
      const safeNext =
        nextUrl && nextUrl.startsWith("/") && !nextUrl.startsWith("//")
          ? nextUrl
          : data.redirectTo || "/student";
      router.replace(safeNext);
    };

    void finishOAuth();
    return () => {
      active = false;
    };
  }, [params, router]);

  return (
    <div className="min-h-screen flex items-center justify-center p-4 grindit-gradient">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center">
          <Link href="/">
            <GrinditUpLogo inverted showTagline size="lg" layout="stacked" className="mx-auto" />
          </Link>
        </div>

        <Card className="p-6 sm:p-8 text-center space-y-4 shadow-2xl">
          {errorMsg ? (
            <>
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <h1 className="text-xl font-extrabold">Student Sign-In Failed</h1>
              <p className="text-xs text-slate-600 dark:text-slate-300">{errorMsg}</p>
              <div className="flex justify-center gap-2 pt-2">
                <Link href="/login">
                  <Button variant="primary" size="sm">
                    Back to Login
                  </Button>
                </Link>
                <Link href="/register?type=student">
                  <Button variant="outline" size="sm">
                    Student Register
                  </Button>
                </Link>
              </div>
            </>
          ) : (
            <>
              <Loader2 className="h-10 w-10 animate-spin text-violet-600 mx-auto" />
              <h1 className="text-lg font-extrabold">Completing Student Sign-In...</h1>
              <p className="text-xs text-slate-500">
                Verifying your account and opening your Student Portal.
              </p>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}

export default function OAuthCallbackPage() {
  return (
    <Suspense fallback={<div className="min-h-screen grindit-gradient" />}>
      <OAuthCallbackContent />
    </Suspense>
  );
}
