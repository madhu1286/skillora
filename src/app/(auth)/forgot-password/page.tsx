"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { KeyRound, Mail, Phone, ShieldCheck } from "lucide-react";
import { GrinditUpLogo } from "@/components/brand/GrinditUpLogo";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

function ForgotPasswordInner() {
  const params = useSearchParams();
  const router = useRouter();
  const legacyToken = params.get("token");
  const { toast } = useToast();

  const [email, setEmail] = useState("");
  const [channel, setChannel] = useState<"email" | "phone">("email");
  const [loading, setLoading] = useState(false);

  if (legacyToken) {
    router.replace(`/reset-password?token=${encodeURIComponent(legacyToken)}`);
    return null;
  }

  const submitForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, channel }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Request failed");

      toast({
        type: "success",
        title: "Reset & 2-Step Code Initiated",
        description: data.message,
      });

      if (data.otpInfo?.devOtpPreview && typeof window !== "undefined") {
        window.sessionStorage.setItem(
          "grindit-up_dev_otp_preview",
          JSON.stringify(data.otpInfo)
        );
      }

      if (data.resetUrl) {
        router.push(data.resetUrl);
      }
    } catch (err) {
      toast({
        type: "error",
        title: "Error",
        description: err instanceof Error ? err.message : "Failed",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 grindit-gradient">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center">
          <Link href="/">
            <GrinditUpLogo inverted size="lg" layout="stacked" className="mx-auto" />
          </Link>
        </div>
        <Card className="p-6 sm:p-8 space-y-5 shadow-2xl">
          <div>
            <Badge variant="purple" className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5" /> 2-Step Verification Enabled
            </Badge>
            <div className="flex items-center gap-2 mt-2">
              <KeyRound className="h-5 w-5 text-violet-600" />
              <h1 className="text-xl font-extrabold">Forgot Password</h1>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              We&apos;ll send a reset link redirecting to{" "}
              <code className="font-mono">/reset-password</code> and verify your identity via Gmail or Phone Number.
            </p>
          </div>

          <form onSubmit={submitForgot} className="space-y-4">
            <div>
              <label className="text-xs font-semibold">Registered Email *</label>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gmail.com"
                className="mt-1"
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold">
                2-Step Verification Method
              </label>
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
                  Gmail OTP
                </button>
                <button
                  type="button"
                  onClick={() => setChannel("phone")}
                  className={cn(
                    "flex items-center justify-center gap-2 rounded-xl border p-3 text-xs font-bold cursor-pointer",
                    channel === "phone"
                      ? "border-violet-600 bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-cyan-300"
                      : "border-slate-200 dark:border-slate-800"
                  )}
                >
                  <Phone className="h-4 w-4" />
                  Phone OTP
                </button>
              </div>
            </div>

            <Button type="submit" disabled={loading} size="lg" className="w-full">
              {loading ? "Sending Reset Link..." : "Send Reset Link & 2-Step Code"}
            </Button>
          </form>

          <p className="text-center text-xs text-slate-500">
            Remember your password?{" "}
            <Link href="/login" className="text-violet-600 dark:text-cyan-400 font-semibold hover:underline">
              Back to Sign In
            </Link>
          </p>
        </Card>
      </div>
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen grindit-gradient" />}>
      <ForgotPasswordInner />
    </Suspense>
  );
}
