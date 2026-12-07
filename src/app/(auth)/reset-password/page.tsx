"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import {
  CheckCircle2,
  KeyRound,
  LogIn,
  Mail,
  Phone,
  ShieldCheck,
} from "lucide-react";
import { GrinditUpLogo } from "@/components/brand/GrinditUpLogo";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { LoadingState } from "@/components/ui/states";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

interface SessionInfo {
  resetToken: string;
  email: string;
  maskedEmail: string;
  hasPhone: boolean;
  maskedPhone: string | null;
  twoFactorRequired: boolean;
  twoFactorVerified: boolean;
}

function ResetPasswordInner() {
  const params = useSearchParams();
  const router = useRouter();
  const { toast } = useToast();

  const tokenParam = params.get("token");
  const codeParam = params.get("code");
  const channelParam = params.get("channel") === "phone" ? "phone" : "email";

  const [initializing, setInitializing] = useState(true);
  const [initError, setInitError] = useState<string | null>(null);
  const [sessionInfo, setSessionInfo] = useState<SessionInfo | null>(null);

  const [channel, setChannel] = useState<"email" | "phone">(channelParam);
  const [otp, setOtp] = useState("");
  const [otpSentInfo, setOtpSentInfo] = useState<{
    destinationMasked: string;
    deliveryMode: string;
    devOtpPreview?: string;
  } | null>(null);

  const [actionMode, setActionMode] = useState<"change_password" | "direct_login">(
    "change_password"
  );
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    async function init() {
      setInitializing(true);
      setInitError(null);
      try {
        // Check if Supabase redirected with #access_token=... or ?code=...
        let supabaseAccessToken: string | null = null;
        if (typeof window !== "undefined" && window.location.hash.includes("access_token=")) {
          const hashParams = new URLSearchParams(window.location.hash.slice(1));
          supabaseAccessToken = hashParams.get("access_token");
        } else if (
          codeParam &&
          process.env.NEXT_PUBLIC_SUPABASE_URL &&
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
        ) {
          const supa = createClient(
            process.env.NEXT_PUBLIC_SUPABASE_URL,
            process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
          );
          const { data } = await supa.auth.exchangeCodeForSession(codeParam);
          supabaseAccessToken = data?.session?.access_token ?? null;
        }

        if (supabaseAccessToken) {
          const res = await fetch("/api/auth/reset-password", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "init_from_supabase",
              supabaseAccessToken,
            }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Invalid Supabase recovery link");
          setSessionInfo(data);
          return;
        }

        if (tokenParam) {
          const res = await fetch("/api/auth/reset-password", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "init_from_token",
              resetToken: tokenParam,
            }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Reset link is invalid or expired");
          setSessionInfo(data);

          if (typeof window !== "undefined") {
            const cached = window.sessionStorage.getItem("grindit-up_dev_otp_preview");
            if (cached) {
              setOtpSentInfo(JSON.parse(cached));
              window.sessionStorage.removeItem("grindit-up_dev_otp_preview");
            }
          }
          return;
        }

        setInitError("No password reset link or token found. Start from Forgot Password.");
      } catch (err) {
        setInitError(err instanceof Error ? err.message : "Failed to load reset session");
      } finally {
        setInitializing(false);
      }
    }

    init();
  }, [codeParam, tokenParam]);

  const sendOtp = async () => {
    if (!sessionInfo) return;
    setBusy(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_otp",
          resetToken: sessionInfo.resetToken,
          channel,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not send code");
      setOtpSentInfo(data.otpInfo);
      toast({ type: "success", title: "2-Step Code Ready", description: data.message });
    } catch (err) {
      toast({
        type: "error",
        title: "Failed",
        description: err instanceof Error ? err.message : "Error sending code",
      });
    } finally {
      setBusy(false);
    }
  };

  const verifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sessionInfo) return;
    setBusy(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify_otp",
          resetToken: sessionInfo.resetToken,
          otp,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invalid code");
      setSessionInfo({ ...sessionInfo, twoFactorVerified: true });
      toast({ type: "success", title: "Verified!", description: data.message });
    } catch (err) {
      toast({
        type: "error",
        title: "Verification Failed",
        description: err instanceof Error ? err.message : "Invalid code",
      });
    } finally {
      setBusy(false);
    }
  };

  const completeAction = async (mode: "change_password" | "direct_login") => {
    if (!sessionInfo) return;
    if (mode === "change_password") {
      if (newPassword.length < 8) {
        toast({ type: "error", title: "Password must be at least 8 characters" });
        return;
      }
      if (newPassword !== confirmPassword) {
        toast({ type: "error", title: "Passwords do not match" });
        return;
      }
    }

    setBusy(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "complete_reset",
          resetToken: sessionInfo.resetToken,
          mode,
          newPassword: mode === "change_password" ? newPassword : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to complete action");
      window.dispatchEvent(new Event("grindit-up-auth-changed"));
      toast({ type: "success", title: "Success", description: data.message });
      router.replace(data.redirectTo || "/student");
    } catch (err) {
      toast({
        type: "error",
        title: "Error",
        description: err instanceof Error ? err.message : "Action failed",
      });
    } finally {
      setBusy(false);
    }
  };

  const unlocked =
    sessionInfo && (!sessionInfo.twoFactorRequired || sessionInfo.twoFactorVerified);

  return (
    <div className="min-h-screen flex items-center justify-center p-4 grindit-gradient">
      <div className="w-full max-w-lg space-y-5 my-8">
        <div className="text-center">
          <Link href="/">
            <GrinditUpLogo inverted size="lg" layout="stacked" className="mx-auto" />
          </Link>
        </div>

        <Card className="p-6 sm:p-8 space-y-5 shadow-2xl">
          {initializing ? (
            <LoadingState label="Verifying reset link..." />
          ) : initError || !sessionInfo ? (
            <div className="text-center space-y-4 py-4">
              <KeyRound className="h-10 w-10 text-rose-500 mx-auto" />
              <h1 className="text-xl font-bold">Reset Link Required</h1>
              <p className="text-xs text-slate-500">{initError}</p>
              <Link href="/forgot-password">
                <Button variant="primary">Request Password Reset</Button>
              </Link>
            </div>
          ) : !unlocked ? (
            <div className="space-y-4">
              <div>
                <Badge variant="warning" className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5" /> 2-Step Verification Required
                </Badge>
                <h1 className="text-2xl font-extrabold mt-2">Verify Your Identity</h1>
                <p className="text-xs text-slate-500 mt-1">
                  Account: <strong>{sessionInfo.maskedEmail}</strong>. Choose Gmail or Phone Number to receive your 6-digit verification code.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setChannel("email")}
                  className={cn(
                    "flex items-center justify-center gap-2 rounded-xl border p-3 text-xs font-bold cursor-pointer",
                    channel === "email"
                      ? "border-violet-600 bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-cyan-300"
                      : "border-slate-200 dark:border-slate-800"
                  )}
                >
                  <Mail className="h-4 w-4" />
                  Gmail ({sessionInfo.maskedEmail})
                </button>
                <button
                  type="button"
                  disabled={!sessionInfo.hasPhone}
                  onClick={() => setChannel("phone")}
                  className={cn(
                    "flex items-center justify-center gap-2 rounded-xl border p-3 text-xs font-bold cursor-pointer disabled:opacity-50",
                    channel === "phone"
                      ? "border-violet-600 bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-cyan-300"
                      : "border-slate-200 dark:border-slate-800"
                  )}
                >
                  <Phone className="h-4 w-4" />
                  {sessionInfo.hasPhone
                    ? `Phone (${sessionInfo.maskedPhone})`
                    : "No Phone Linked"}
                </button>
              </div>

              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={sendOtp}
                className="w-full"
              >
                {otpSentInfo ? "Resend 6-Digit Code" : "Send 6-Digit Verification Code"}
              </Button>

              {otpSentInfo && (
                <div className="rounded-xl bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200 dark:border-cyan-800 p-3 text-xs space-y-1">
                  <p className="font-semibold text-cyan-900 dark:text-cyan-200">
                    Code target: {otpSentInfo.destinationMasked}
                  </p>
                  {otpSentInfo.deliveryMode === "local_dev_preview" &&
                    otpSentInfo.devOtpPreview && (
                      <p className="text-cyan-800 dark:text-cyan-300">
                        External Email/SMS credentials are not configured in{" "}
                        <code>.env.local</code>. Local test OTP:{" "}
                        <code className="font-mono font-bold text-sm">
                          {otpSentInfo.devOtpPreview}
                        </code>
                      </p>
                    )}
                </div>
              )}

              <form onSubmit={verifyOtp} className="space-y-3">
                <div>
                  <label className="text-xs font-semibold">Enter 6-Digit Code</label>
                  <Input
                    required
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                    placeholder="123456"
                    className="mt-1 font-mono text-center text-lg tracking-[0.35em]"
                  />
                </div>
                <Button type="submit" disabled={busy || otp.length < 6} size="lg" className="w-full">
                  Verify 2-Step Code
                </Button>
              </form>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <Badge variant="success" className="inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Identity Verified
                </Badge>
                <h1 className="text-2xl font-extrabold mt-2">
                  Choose How to Continue
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Verified for <strong>{sessionInfo.email}</strong>. You can either set a new password or sign in directly to your portal.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-100 dark:bg-slate-800/80 p-1.5">
                <button
                  type="button"
                  onClick={() => setActionMode("change_password")}
                  className={cn(
                    "rounded-xl py-2.5 px-3 text-xs font-bold cursor-pointer",
                    actionMode === "change_password"
                      ? "bg-violet-600 text-white"
                      : "text-slate-600 dark:text-slate-300"
                  )}
                >
                  Change Password
                </button>
                <button
                  type="button"
                  onClick={() => setActionMode("direct_login")}
                  className={cn(
                    "rounded-xl py-2.5 px-3 text-xs font-bold cursor-pointer",
                    actionMode === "direct_login"
                      ? "bg-cyan-500 text-slate-950"
                      : "text-slate-600 dark:text-slate-300"
                  )}
                >
                  Login Directly
                </button>
              </div>

              {actionMode === "change_password" ? (
                <div className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold">New Password (min 8 chars)</label>
                    <div className="mt-1">
                      <PasswordInput
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Enter new password"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Confirm New Password</label>
                    <div className="mt-1">
                      <PasswordInput
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Confirm new password"
                      />
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="lg"
                    disabled={busy}
                    onClick={() => completeAction("change_password")}
                    className="w-full"
                  >
                    <KeyRound className="h-4 w-4" />
                    {busy ? "Updating..." : "Update Password & Sign In"}
                  </Button>
                </div>
              ) : (
                <div className="space-y-4 rounded-xl border border-cyan-200 dark:border-cyan-800 bg-cyan-50/50 dark:bg-cyan-950/20 p-4">
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Your identity has passed 2-step verification. Click below to sign directly into your Grindit Up portal without changing your password.
                  </p>
                  <Button
                    type="button"
                    variant="cyan"
                    size="lg"
                    disabled={busy}
                    onClick={() => completeAction("direct_login")}
                    className="w-full"
                  >
                    <LogIn className="h-4 w-4" />
                    {busy ? "Signing In..." : "Login Directly to My Portal →"}
                  </Button>
                </div>
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen grindit-gradient" />}>
      <ResetPasswordInner />
    </Suspense>
  );
}
