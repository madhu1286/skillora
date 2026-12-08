"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  GraduationCap,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Shield,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { GrinditUpLogo } from "@/components/brand/GrinditUpLogo";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { useToast } from "@/components/ui/toast";
import { StudentSocialAuthButtons } from "@/components/auth/StudentSocialAuthButtons";
import { cn } from "@/lib/utils";
import type { SessionUser } from "@/types";

const schema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

type FormValues = z.infer<typeof schema>;
type PortalTab = "student" | "faculty" | "mentor" | "admin";

const PORTAL_TABS: Array<{
  id: PortalTab;
  label: string;
  subtitle: string;
  icon: React.ReactNode;
}> = [
  {
    id: "student",
    label: "Student",
    subtitle: "Sign in to courses, internships & select your mentor",
    icon: <GraduationCap className="h-4 w-4" />,
  },
  {
    id: "faculty",
    label: "Faculty",
    subtitle: "Manage skill courses, modules, internships & workshops",
    icon: <UserCheck className="h-4 w-4" />,
  },
  {
    id: "mentor",
    label: "Mentor",
    subtitle: "Registered mentors track free-course learners & module completion",
    icon: <UserCheck className="h-4 w-4" />,
  },
  {
    id: "admin",
    label: "Admin",
    subtitle: "Platform administration, approvals & analytics",
    icon: <Shield className="h-4 w-4" />,
  },
];

function LoginContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [activeUser, setActiveUser] = useState<SessionUser | null>(null);

  const nextParam = params.get("next") || "";
  const initialTab: PortalTab = nextParam.startsWith("/admin")
    ? "admin"
    : nextParam.startsWith("/faculty")
    ? "faculty"
    : nextParam.startsWith("/mentor")
    ? "mentor"
    : "student";
  const [portalTab, setPortalTab] = useState<PortalTab>(initialTab);

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) setActiveUser(data.user as SessionUser);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const target =
      portalTab === "admin"
        ? "/admin"
        : portalTab === "faculty"
        ? "/faculty"
        : portalTab === "mentor"
        ? "/mentor"
        : "/student";
    router.prefetch(nextParam || target);
  }, [portalTab, nextParam, router]);

  const verifiedParam = params.get("verified");

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });

  const submitCredentials = async (values: FormValues) => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, loginPortal: portalTab }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Sign in failed");

      window.dispatchEvent(new Event("grindit-up-auth-changed"));
      toast({
        type: "success",
        title: `Welcome back, ${data.user.full_name}`,
        description: `Opening ${data.user.role.toUpperCase()} portal...`,
      });
      const nextUrl = nextParam || data.redirectTo;
      router.replace(nextUrl);
    } catch (err) {
      toast({
        type: "error",
        title: "Authentication Failed",
        description: err instanceof Error ? err.message : "Invalid credentials",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const activePortal = PORTAL_TABS.find((t) => t.id === portalTab)!;

  return (
    <div className="min-h-screen flex items-center justify-center p-4 grindit-gradient">
      <div className="w-full max-w-lg space-y-5 my-8">
        <div className="text-center">
          <Link href="/">
            <GrinditUpLogo inverted showTagline size="lg" layout="stacked" className="mx-auto" />
          </Link>
        </div>

        <Card className="p-6 sm:p-8 space-y-5 shadow-2xl">
          <div>
            <Badge variant="purple">Role-Based Portals</Badge>
            <h1 className="text-2xl font-extrabold mt-2">Sign in to Grindit Up</h1>
            <p className="text-xs text-slate-500 mt-1">
              Choose your portal below and sign in with your own registered email and password.
            </p>
          </div>

          {activeUser && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs">
                <p className="font-bold text-emerald-900 dark:text-emerald-200">
                  Already signed in as {activeUser.full_name} ({activeUser.role.toUpperCase()})
                </p>
                <p className="text-emerald-700 dark:text-emerald-300/80">
                  {activeUser.email}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Link href={`/${activeUser.role}`}>
                  <Button type="button" size="sm" variant="primary">
                    <LayoutDashboard className="h-3.5 w-3.5" />
                    Open Dashboard
                  </Button>
                </Link>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    await fetch("/api/auth/logout", { method: "POST" });
                    setActiveUser(null);
                  }}
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Switch
                </Button>
              </div>
            </div>
          )}

          {/* 4-Portal Switcher: Student, Faculty, Mentor, Admin */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-2xl bg-slate-100 dark:bg-slate-800/80 p-1.5">
            {PORTAL_TABS.map((tab) => {
              const active = portalTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPortalTab(tab.id)}
                  className={cn(
                    "flex flex-col sm:flex-row items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 text-xs font-bold transition-all cursor-pointer",
                    active
                      ? "bg-violet-600 text-white shadow-sm"
                      : "text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700/60"
                  )}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300">
            <strong>{activePortal.label} Login:</strong> {activePortal.subtitle}
          </div>

          {verifiedParam === "success" && (
            <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 text-xs text-emerald-700 dark:text-emerald-300 font-medium">
              Email verified successfully! You can sign in below.
            </div>
          )}

          <form onSubmit={handleSubmit(submitCredentials)} className="space-y-4">
            <div>
              <label className="text-xs font-semibold">Email Address</label>
              <Input
                type="email"
                placeholder="you@gmail.com"
                className="mt-1"
                {...register("email")}
              />
              {errors.email && (
                <p className="text-xs text-rose-500 mt-1">{errors.email.message}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold">Password</label>
                <Link
                  href="/forgot-password"
                  className="text-xs text-violet-600 dark:text-cyan-400 hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="mt-1">
                <PasswordInput
                  placeholder="Enter your password"
                  {...register("password")}
                />
              </div>
              {errors.password && (
                <p className="text-xs text-rose-500 mt-1">
                  {errors.password.message}
                </p>
              )}
            </div>

            <Button type="submit" disabled={submitting} size="lg" className="w-full">
              <LogIn className="h-4 w-4" />
              {submitting ? "Signing in..." : `Sign In to ${activePortal.label}`}
            </Button>
          </form>

          {portalTab === "student" && (
            <StudentSocialAuthButtons mode="login" nextUrl={nextParam} />
          )}

          {portalTab !== "admin" && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                New to Grindit Up? Create your own account with your own password.
              </p>
              <Link
                href={
                  portalTab === "faculty"
                    ? "/register?type=faculty"
                    : portalTab === "mentor"
                    ? "/register?type=mentor"
                    : "/register?type=student"
                }
              >
                <Button variant="outline" size="sm">
                  <UserPlus className="h-3.5 w-3.5" />
                  Create Account
                </Button>
              </Link>
            </div>
          )}
        </Card>

        <p className="text-center text-xs text-slate-300 flex items-center justify-center gap-1.5">
          <Lock className="h-3.5 w-3.5" />
          Protected by HttpOnly JWT Sessions & Server RBAC
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen grindit-gradient" />}>
      <LoginContent />
    </Suspense>
  );
}
