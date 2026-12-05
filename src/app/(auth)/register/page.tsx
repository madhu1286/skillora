"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2, Clock, UserPlus } from "lucide-react";
import { SkilloraLogo } from "@/components/brand/SkilloraLogo";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

const registerSchema = z
  .object({
    fullName: z.string().min(2, "Full name is required"),
    email: z.string().email("Valid email address is required"),
    phone: z.string().min(8, "Valid phone number is required"),
    collegeName: z.string().optional(),
    place: z.string().optional(),
    state: z.string().optional(),
    qualification: z.string().optional(),
    specialization: z.string().optional(),
    experienceYears: z.string().optional(),
    password: z.string().min(8, "Password must be at least 8 characters"),
    confirmPassword: z.string().min(8, "Please confirm your password"),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type RegisterValues = z.infer<typeof registerSchema>;
type AccountType = "student" | "faculty" | "mentor";

function RegisterContent() {
  const router = useRouter();
  const params = useSearchParams();
  const { toast } = useToast();

  const typeParam = params.get("type");
  const initialType: AccountType =
    typeParam === "faculty" || typeParam === "mentor" ? typeParam : "student";

  const [accountType, setAccountType] = useState<AccountType>(initialType);
  const [submitting, setSubmitting] = useState(false);
  const [pendingMessage, setPendingMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterValues) => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountType,
          fullName: values.fullName,
          email: values.email,
          phone: values.phone,
          collegeName: values.collegeName,
          place: values.place,
          state: values.state,
          qualification: values.qualification,
          specialization: values.specialization,
          experienceYears: values.experienceYears ? Number(values.experienceYears) : undefined,
          password: values.password,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Registration failed");

      if (data.pendingApproval) {
        setPendingMessage(data.message);
        toast({
          type: "info",
          title: "Verification Request Sent",
          description: "An Admin will verify and approve your account.",
        });
        return;
      }

      toast({
        type: "success",
        title: "Account Created!",
        description: "Welcome to Skillora. Opening your student portal...",
      });
      router.push(data.redirectTo || "/student");
      router.refresh();
    } catch (err) {
      toast({
        type: "error",
        title: "Registration Error",
        description: err instanceof Error ? err.message : "Could not register",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 skillora-gradient">
      <div className="w-full max-w-xl space-y-5 my-8">
        <div className="text-center">
          <Link href="/">
            <SkilloraLogo inverted showTagline size="lg" className="mx-auto" />
          </Link>
        </div>

        <Card className="p-6 sm:p-8 space-y-5 shadow-2xl">
          {pendingMessage ? (
            <div className="text-center space-y-4 py-4">
              <div className="mx-auto h-14 w-14 rounded-2xl bg-amber-100 dark:bg-amber-950/50 text-amber-600 flex items-center justify-center">
                <Clock className="h-8 w-8" />
              </div>
              <Badge variant="warning">Pending Admin Verification</Badge>
              <h1 className="text-2xl font-extrabold">Account Request Submitted</h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {pendingMessage}
              </p>
              <div className="flex justify-center gap-3 pt-2">
                <Link href="/login">
                  <Button variant="primary">Go to Login</Button>
                </Link>
                <Link href="/">
                  <Button variant="outline">Back to Home</Button>
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div>
                <Badge variant="cyan">Create Skillora Account</Badge>
                <h1 className="text-2xl font-extrabold mt-2">
                  Join Skillora Today
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Select your role and create your account with your own personal password.
                </p>
              </div>

              {/* Account Type Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {[
                  {
                    id: "student" as const,
                    title: "Student",
                    desc: "Instant access to courses & internships",
                  },
                  {
                    id: "faculty" as const,
                    title: "Faculty",
                    desc: "Teaches courses, internships & workshops",
                  },
                  {
                    id: "mentor" as const,
                    title: "Mentor",
                    desc: "Observes progress & assignments",
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAccountType(opt.id)}
                    className={cn(
                      "rounded-xl border p-3 text-left transition-all cursor-pointer",
                      accountType === opt.id
                        ? "border-violet-600 bg-violet-50/70 dark:bg-violet-950/40 ring-2 ring-violet-500"
                        : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
                    )}
                  >
                    <p className="text-sm font-bold">{opt.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{opt.desc}</p>
                  </button>
                ))}
              </div>

              {accountType !== "student" ? (
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-2">
                  <Clock className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    <strong>Admin Verification Required:</strong> After you create your{" "}
                    <strong className="uppercase">{accountType}</strong> account, an Admin must accept and verify your request before you can sign in.
                  </span>
                </div>
              ) : (
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Student accounts activate immediately upon creation.</span>
                </div>
              )}

              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold">Full Name *</label>
                    <Input
                      placeholder="Your full name"
                      className="mt-1"
                      {...register("fullName")}
                    />
                    {errors.fullName && (
                      <p className="text-xs text-rose-500 mt-1">
                        {errors.fullName.message}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Phone Number *</label>
                    <Input
                      placeholder="+91 98765 43210"
                      className="mt-1"
                      {...register("phone")}
                    />
                    {errors.phone && (
                      <p className="text-xs text-rose-500 mt-1">
                        {errors.phone.message}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold">Email / Gmail Address *</label>
                  <Input
                    type="email"
                    placeholder="you@gmail.com"
                    className="mt-1"
                    {...register("email")}
                  />
                  {errors.email && (
                    <p className="text-xs text-rose-500 mt-1">
                      {errors.email.message}
                    </p>
                  )}
                </div>

                {accountType === "student" ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-semibold">College</label>
                      <Input
                        placeholder="College name"
                        className="mt-1"
                        {...register("collegeName")}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold">City / Place</label>
                      <Input
                        placeholder="Bengaluru"
                        className="mt-1"
                        {...register("place")}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold">State</label>
                      <Input
                        placeholder="Karnataka"
                        className="mt-1"
                        {...register("state")}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="text-xs font-semibold">Qualification</label>
                      <Input
                        placeholder="e.g. M.Tech / B.Tech"
                        className="mt-1"
                        {...register("qualification")}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold">Specialization</label>
                      <Input
                        placeholder="e.g. Full Stack / AI"
                        className="mt-1"
                        {...register("specialization")}
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold">Experience (yrs)</label>
                      <Input
                        type="number"
                        placeholder="3"
                        className="mt-1"
                        {...register("experienceYears")}
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold">Create Password (min 8 chars) *</label>
                    <div className="mt-1">
                      <PasswordInput
                        placeholder="Choose your own password"
                        {...register("password")}
                      />
                    </div>
                    {errors.password && (
                      <p className="text-xs text-rose-500 mt-1">
                        {errors.password.message}
                      </p>
                    )}
                  </div>
                  <div>
                    <label className="text-xs font-semibold">Confirm Password *</label>
                    <div className="mt-1">
                      <PasswordInput
                        placeholder="Re-enter your password"
                        {...register("confirmPassword")}
                      />
                    </div>
                    {errors.confirmPassword && (
                      <p className="text-xs text-rose-500 mt-1">
                        {errors.confirmPassword.message}
                      </p>
                    )}
                  </div>
                </div>

                <Button type="submit" disabled={submitting} size="lg" className="w-full">
                  <UserPlus className="h-4 w-4" />
                  {submitting
                    ? "Submitting..."
                    : accountType === "student"
                    ? "Create Student Account"
                    : `Request ${accountType === "faculty" ? "Faculty" : "Mentor"} Account`}
                </Button>
              </form>

              <p className="text-center text-xs text-slate-500">
                Already have an account?{" "}
                <Link
                  href="/login"
                  className="font-semibold text-violet-600 dark:text-cyan-400 hover:underline"
                >
                  Sign in here
                </Link>
              </p>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-screen skillora-gradient" />}>
      <RegisterContent />
    </Suspense>
  );
}
