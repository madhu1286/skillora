"use client";

import React, { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  FileBadge2,
  Loader2,
  Lock,
  MailCheck,
  MapPin,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
} from "lucide-react";
import { GrinditUpLogo } from "@/components/brand/GrinditUpLogo";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { useToast } from "@/components/ui/toast";
import { StudentSocialAuthButtons } from "@/components/auth/StudentSocialAuthButtons";
import {
  ALL_CITY_STATE_PAIRS,
  INDIA_STATES,
  INDIA_STATES_CITIES,
} from "@/lib/data/india-colleges";
import { useLocationColleges } from "@/lib/hooks/use-location-colleges";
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
    institutionName: z.string().optional(),
    idCardUrl: z.string().optional(),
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
  const [step, setStep] = useState<1 | 2>(1);
  const [submitting, setSubmitting] = useState(false);
  const [pendingMessage, setPendingMessage] = useState<string | null>(null);
  const [collegeDropdownOpen, setCollegeDropdownOpen] = useState(false);
  const [customCityMode, setCustomCityMode] = useState(false);
  const [uploadingIdCard, setUploadingIdCard] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpInput, setOtpInput] = useState("");
  const [otpSentEmail, setOtpSentEmail] = useState<string>("");
  const [verifiedEmail, setVerifiedEmail] = useState<string>("");
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const collegeContainerRef = useRef<HTMLDivElement | null>(null);
  const idCardInputRef = useRef<HTMLInputElement | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    trigger,
    formState: { errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      collegeName: "",
      place: "",
      state: "",
      institutionName: "",
      idCardUrl: "",
    },
  });

  const emailValue = (watch("email") || "").trim().toLowerCase();
  const fullNameValue = watch("fullName") || "";
  const isEmailVerified = Boolean(emailValue && verifiedEmail === emailValue);
  const isOtpSentForCurrent = Boolean(emailValue && otpSentEmail === emailValue);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const collegeValue = watch("collegeName") || "";
  const cityValue = watch("place") || "";
  const stateValue = watch("state") || "";
  const idCardValue = watch("idCardUrl") || "";

  useEffect(() => {
    register("collegeName");
    register("place");
    register("state");
    register("idCardUrl");
  }, [register]);

  const availableCities = useMemo(() => {
    if (stateValue && INDIA_STATES_CITIES[stateValue]) {
      return INDIA_STATES_CITIES[stateValue];
    }
    return Array.from(new Set(ALL_CITY_STATE_PAIRS.map((p) => p.city))).sort();
  }, [stateValue]);

  const {
    colleges: matchingColleges,
    searchingColleges,
    requestLocationAccess,
  } = useLocationColleges({
    query: collegeValue,
    city: cityValue,
    state: stateValue,
    onDetectedLocation: (loc) => {
      if (loc.state) {
        setValue("state", loc.state, { shouldDirty: true });
      }
      if (loc.city) {
        const list = loc.state && INDIA_STATES_CITIES[loc.state] ? INDIA_STATES_CITIES[loc.state] : availableCities;
        setCustomCityMode(!list.includes(loc.city));
        setValue("place", loc.city, { shouldDirty: true });
      }
    },
  });

  const autoLocPromptedRef = useRef(false);
  useEffect(() => {
    if (accountType === "student" && !autoLocPromptedRef.current) {
      autoLocPromptedRef.current = true;
      if (!cityValue && !stateValue) {
        void requestLocationAccess({ silent: true });
      }
    }
  }, [accountType, cityValue, stateValue, requestLocationAccess]);

  const handleIdCardUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingIdCard(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload/id-card", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "ID card upload failed");
      setValue("idCardUrl", data.url, { shouldDirty: true });
      toast({
        type: "success",
        title: "Institution ID Card Uploaded",
        description: "Admin will be able to open and verify your ID card.",
      });
    } catch (err) {
      toast({
        type: "error",
        title: "Upload Failed",
        description:
          err instanceof Error ? err.message : "Could not upload ID card",
      });
    } finally {
      setUploadingIdCard(false);
      if (idCardInputRef.current) idCardInputRef.current.value = "";
    }
  };

  const handleSendSignupOtp = async () => {
    if (!emailValue || !emailValue.includes("@")) {
      toast({
        type: "error",
        title: "Valid Email Required",
        description: "Enter your Gmail or institutional email first.",
      });
      return;
    }
    setSendingOtp(true);
    setDevOtpHint(null);
    try {
      const res = await fetch("/api/auth/send-signup-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailValue, fullName: fullNameValue }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not send OTP");
      setOtpSentEmail(emailValue);
      setVerifiedEmail("");
      setOtpInput("");
      setCooldown(30);
      if (data.devOtpPreview) setDevOtpHint(data.devOtpPreview);
      toast({
        type: "success",
        title: "Verification OTP Sent",
        description: data.message,
      });
    } catch (err) {
      toast({
        type: "error",
        title: "Cannot Send OTP",
        description: err instanceof Error ? err.message : "Failed to send OTP",
      });
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifySignupOtp = async () => {
    if (!emailValue || otpInput.trim().length !== 6) {
      toast({
        type: "error",
        title: "Enter 6-Digit OTP",
        description: "Please enter the 6-digit code sent to your Gmail.",
      });
      return;
    }
    setVerifyingOtp(true);
    try {
      const res = await fetch("/api/auth/verify-signup-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: emailValue, otp: otpInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.verified) {
        throw new Error(data.error || "Invalid OTP code");
      }
      setVerifiedEmail(emailValue);
      setDevOtpHint(null);
      toast({
        type: "success",
        title: "Gmail Verified!",
        description: "Your email is verified. Finish creating your account.",
      });
    } catch (err) {
      toast({
        type: "error",
        title: "Verification Failed",
        description: err instanceof Error ? err.message : "Invalid OTP",
      });
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleProceedToNextStep = async () => {
    if (!isEmailVerified) {
      toast({
        type: "error",
        title: "Email Verification Required",
        description:
          "Your Email / Gmail is not verified yet. Verify it with OTP before proceeding to the next step.",
      });
      return;
    }
    const validStep1 = await trigger(["fullName", "phone", "email"]);
    if (!validStep1) return;
    setStep(2);
  };

  const onSubmit = async (values: RegisterValues) => {
    const normalizedEmail = values.email.trim().toLowerCase();
    if (!isEmailVerified || verifiedEmail !== normalizedEmail) {
      setStep(1);
      toast({
        type: "error",
        title: "Gmail OTP Verification Required",
        description:
          "Please verify your Email / Gmail address with the 6-digit OTP before proceeding to the next step.",
      });
      return;
    }

    if (accountType === "faculty" && !values.idCardUrl?.trim()) {
      toast({
        type: "error",
        title: "Institution ID Card Required",
        description:
          "Please upload your Institution ID Card so an Admin can verify your faculty request.",
      });
      return;
    }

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
          institutionName: values.institutionName,
          idCardUrl: values.idCardUrl,
          emailOtp: otpInput.trim() || undefined,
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

      window.dispatchEvent(new Event("grindit-up-auth-changed"));
      toast({
        type: "success",
        title: "Account Created!",
        description: "Welcome to Grindit Up. Opening your student portal...",
      });
      router.replace(data.redirectTo || "/student");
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
    <div className="min-h-screen flex items-center justify-center p-4 grindit-gradient">
      <div className="w-full max-w-xl space-y-5 my-8">
        <div className="text-center">
          <Link href="/">
            <GrinditUpLogo inverted showTagline size="lg" layout="stacked" className="mx-auto" />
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
              <div className="flex items-center justify-between gap-3">
                <div>
                  <Badge variant="cyan">Create Grindit Up Account</Badge>
                  <h1 className="text-2xl font-extrabold mt-2">
                    Join Grindit Up Today
                  </h1>
                  <p className="text-xs text-slate-500 mt-1">
                    {step === 1
                      ? "Step 1: Verify your Email / Gmail address before proceeding to profile setup."
                      : "Step 2: Complete your academic or faculty details and create your password."}
                  </p>
                </div>
                <span className="shrink-0 rounded-full border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 py-1 text-xs font-bold text-slate-600 dark:text-slate-300">
                  Step {step} of 2
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className={cn(
                    "rounded-xl px-3 py-2 text-left text-xs font-bold border transition-colors cursor-pointer",
                    step === 1
                      ? "border-violet-600 bg-violet-600 text-white"
                      : "border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300"
                  )}
                >
                  1. Verify Gmail {isEmailVerified ? "✓" : ""}
                </button>
                <button
                  type="button"
                  onClick={() => void handleProceedToNextStep()}
                  disabled={!isEmailVerified}
                  className={cn(
                    "rounded-xl px-3 py-2 text-left text-xs font-bold border transition-colors flex items-center justify-between gap-2",
                    step === 2 && isEmailVerified
                      ? "border-violet-600 bg-violet-600 text-white cursor-pointer"
                      : isEmailVerified
                      ? "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-violet-400 cursor-pointer"
                      : "border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/60 text-slate-400 cursor-not-allowed"
                  )}
                >
                  <span>2. Profile &amp; Password</span>
                  {!isEmailVerified && <Lock className="h-3.5 w-3.5 shrink-0" />}
                </button>
              </div>

              {step === 1 && (
                <>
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
                    <>
                      <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 text-xs text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>Student accounts activate immediately upon creation.</span>
                      </div>
                      <StudentSocialAuthButtons mode="signup" />
                    </>
                  )}
                </>
              )}

              <form
                onSubmit={(e) => {
                  if (step === 1) {
                    e.preventDefault();
                    void handleProceedToNextStep();
                    return;
                  }
                  return handleSubmit(onSubmit)(e);
                }}
                className="space-y-4"
              >
                {step === 1 && (
                  <>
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

                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold">
                          Email / Gmail Address *
                        </label>
                        {isEmailVerified && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 px-2.5 py-0.5 text-[11px] font-bold">
                            <MailCheck className="h-3.5 w-3.5" />
                            Gmail Verified
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <Input
                          type="email"
                          placeholder="you@gmail.com"
                          className="flex-1"
                          {...register("email", {
                            onChange: () => {
                              if (verifiedEmail) setVerifiedEmail("");
                              if (otpSentEmail) setOtpSentEmail("");
                              if (otpInput) setOtpInput("");
                              setDevOtpHint(null);
                              setStep(1);
                            },
                          })}
                        />
                        <Button
                          type="button"
                          variant={isEmailVerified ? "outline" : "cyan"}
                          size="md"
                          disabled={sendingOtp || cooldown > 0 || !emailValue}
                          onClick={handleSendSignupOtp}
                          className="shrink-0"
                        >
                          {sendingOtp
                            ? "Sending..."
                            : cooldown > 0
                            ? `Resend (${cooldown}s)`
                            : isEmailVerified
                            ? "Verified ✓"
                            : isOtpSentForCurrent
                            ? "Resend OTP"
                            : "Send OTP"}
                        </Button>
                      </div>
                      {errors.email && (
                        <p className="text-xs text-rose-500 mt-1">
                          {errors.email.message}
                        </p>
                      )}

                      {isOtpSentForCurrent && !isEmailVerified && (
                        <div className="rounded-xl border border-cyan-200 dark:border-cyan-800 bg-cyan-50/70 dark:bg-cyan-950/30 p-3 space-y-2">
                          <p className="text-xs font-semibold text-cyan-900 dark:text-cyan-200 flex items-center gap-1.5">
                            <ShieldCheck className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
                            Enter the 6-digit OTP sent to {emailValue}
                          </p>
                          <div className="flex flex-col sm:flex-row gap-2">
                            <Input
                              maxLength={6}
                              inputMode="numeric"
                              placeholder="6-digit OTP"
                              value={otpInput}
                              onChange={(e) =>
                                setOtpInput(e.target.value.replace(/\D/g, ""))
                              }
                              className="tracking-widest font-mono font-bold text-center sm:w-44"
                            />
                            <Button
                              type="button"
                              variant="primary"
                              size="md"
                              disabled={verifyingOtp || otpInput.trim().length !== 6}
                              onClick={handleVerifySignupOtp}
                            >
                              {verifyingOtp ? "Verifying..." : "Verify OTP"}
                            </Button>
                          </div>
                          {devOtpHint && (
                            <p className="text-[11px] font-mono text-amber-700 dark:text-amber-300">
                              Local Dev Preview OTP (localhost only): <strong>{devOtpHint}</strong>
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {!isEmailVerified && (
                      <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
                        <Lock className="h-4 w-4 shrink-0" />
                        <span>
                          Verify your Email / Gmail address via OTP before proceeding to the next step.
                        </span>
                      </div>
                    )}

                    <Button
                      type="button"
                      size="lg"
                      disabled={!isEmailVerified}
                      onClick={() => void handleProceedToNextStep()}
                      className="w-full"
                    >
                      {isEmailVerified ? (
                        <>
                          Continue to Next Step
                          <ArrowRight className="h-4 w-4" />
                        </>
                      ) : (
                        <>
                          <Lock className="h-4 w-4" />
                          Verify Gmail to Proceed
                        </>
                      )}
                    </Button>
                  </>
                )}

                {step === 2 && isEmailVerified && (
                  <>
                    <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-200 min-w-0">
                        <MailCheck className="h-4 w-4 shrink-0" />
                        <span className="truncate">
                          <strong className="uppercase">{accountType}</strong> •{" "}
                          {fullNameValue || "Verified User"} ({emailValue})
                        </span>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setStep(1)}
                        className="shrink-0"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Back
                      </Button>
                    </div>

                {accountType === "student" ? (
                  <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div
                      className="relative"
                      ref={collegeContainerRef}
                      onBlur={(e) => {
                        if (
                          collegeContainerRef.current &&
                          !collegeContainerRef.current.contains(
                            e.relatedTarget as Node | null
                          )
                        ) {
                          setCollegeDropdownOpen(false);
                        }
                      }}
                    >
                      <label className="text-xs font-semibold flex items-center justify-between">
                        <span>College</span>
                        {searchingColleges && (
                          <Loader2 className="h-3 w-3 animate-spin text-slate-400" />
                        )}
                      </label>
                      <Input
                        placeholder="Type college name..."
                        autoComplete="off"
                        className="mt-1"
                        value={collegeValue}
                        onFocus={() => setCollegeDropdownOpen(true)}
                        onChange={(e) => {
                          setValue("collegeName", e.target.value, {
                            shouldDirty: true,
                          });
                          setCollegeDropdownOpen(true);
                        }}
                      />
                      {collegeDropdownOpen &&
                        (matchingColleges.length > 0 || collegeValue.trim().length > 0) && (
                          <div className="absolute left-0 right-0 top-full z-40 mt-1 max-h-60 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl">
                            {matchingColleges.map((c) => (
                              <button
                                key={`${c.name}-${c.city}`}
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => {
                                  setValue("collegeName", c.name, {
                                    shouldDirty: true,
                                  });
                                  setValue("state", c.state, {
                                    shouldDirty: true,
                                  });
                                  setValue("place", c.city, {
                                    shouldDirty: true,
                                  });
                                  setCustomCityMode(false);
                                  setCollegeDropdownOpen(false);
                                }}
                                className="w-full text-left px-3 py-2 text-xs hover:bg-violet-50 dark:hover:bg-slate-800 border-b border-slate-100 dark:border-slate-800 last:border-b-0 cursor-pointer"
                              >
                                <p className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                                  <Building2 className="h-3.5 w-3.5 text-violet-600 dark:text-cyan-400 shrink-0" />
                                  <span className="truncate">{c.name}</span>
                                </p>
                                <p className="text-[11px] text-slate-500 pl-5 flex items-center gap-1">
                                  <MapPin className="h-3 w-3 shrink-0" />
                                  {c.city}, {c.state}
                                </p>
                              </button>
                            ))}
                            {collegeValue.trim() && (
                              <button
                                type="button"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => setCollegeDropdownOpen(false)}
                                className="w-full text-left px-3 py-2 text-[11px] font-semibold text-violet-700 dark:text-cyan-400 bg-slate-50 dark:bg-slate-950/60 hover:bg-violet-50 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                Use &ldquo;{collegeValue.trim()}&rdquo;
                              </button>
                            )}
                          </div>
                        )}
                    </div>

                    <div>
                      <label className="text-xs font-semibold">City / Place</label>
                      {customCityMode ? (
                        <div className="mt-1 space-y-1">
                          <Input
                            placeholder="Enter city / town"
                            value={cityValue}
                            onChange={(e) =>
                              setValue("place", e.target.value, {
                                shouldDirty: true,
                              })
                            }
                          />
                          <button
                            type="button"
                            onClick={() => {
                              setCustomCityMode(false);
                              setValue("place", "");
                            }}
                            className="text-[11px] text-violet-600 dark:text-cyan-400 hover:underline cursor-pointer"
                          >
                            Back to city list
                          </button>
                        </div>
                      ) : (
                        <Select
                          className="mt-1"
                          value={
                            availableCities.includes(cityValue)
                              ? cityValue
                              : ""
                          }
                          onChange={(e) => {
                            const nextCity = e.target.value;
                            if (nextCity === "__custom__") {
                              setCustomCityMode(true);
                              setValue("place", "");
                              return;
                            }
                            setValue("place", nextCity, { shouldDirty: true });
                            if (!stateValue && nextCity) {
                              const pair = ALL_CITY_STATE_PAIRS.find(
                                (p) => p.city === nextCity
                              );
                              if (pair) {
                                setValue("state", pair.state, {
                                  shouldDirty: true,
                                });
                              }
                            }
                          }}
                        >
                          <option value="">Select City / Place</option>
                          {availableCities.map((city) => (
                            <option key={city} value={city}>
                              {city}
                            </option>
                          ))}
                          <option value="__custom__">+ Other City / Town</option>
                        </Select>
                      )}
                    </div>

                    <div>
                      <label className="text-xs font-semibold">State</label>
                      <Select
                        className="mt-1"
                        value={stateValue}
                        onChange={(e) => {
                          const nextState = e.target.value;
                          setValue("state", nextState, { shouldDirty: true });
                          const stateCities =
                            INDIA_STATES_CITIES[nextState] || [];
                          if (
                            cityValue &&
                            nextState &&
                            !stateCities.includes(cityValue)
                          ) {
                            setValue("place", "");
                            setCustomCityMode(false);
                          }
                        }}
                      >
                        <option value="">Select State</option>
                        {INDIA_STATES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </Select>
                    </div>
                  </div>
                  {(cityValue || stateValue) && matchingColleges.length > 0 && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-3 space-y-2">
                      <p className="text-[11px] font-bold flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                        <Building2 className="h-3.5 w-3.5 text-[#2F71E3]" />
                        Colleges near {[cityValue, stateValue].filter(Boolean).join(", ")}:
                      </p>
                      <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                        {matchingColleges.map((c) => (
                          <button
                            key={`signup-chip-${c.name}-${c.city}`}
                            type="button"
                            onClick={() => {
                              setValue("collegeName", c.name, { shouldDirty: true });
                              if (c.state) setValue("state", c.state, { shouldDirty: true });
                              if (c.city) {
                                setCustomCityMode(false);
                                setValue("place", c.city, { shouldDirty: true });
                              }
                            }}
                            className={`rounded-lg px-2 py-1 text-[11px] border cursor-pointer transition-colors ${
                              collegeValue === c.name
                                ? "border-[#2F71E3] bg-blue-50 dark:bg-blue-950/50 text-[#2F71E3] dark:text-blue-200 font-bold"
                                : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#2F71E3]/60"
                            }`}
                          >
                            {c.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  </div>
                ) : (
                  <div className="space-y-4">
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

                    {accountType === "faculty" && (
                      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3.5 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                          <div>
                            <label className="text-xs font-semibold">
                              Institution / College Name
                            </label>
                            <Input
                              placeholder="e.g. RV College of Engineering"
                              className="mt-1"
                              {...register("institutionName")}
                            />
                          </div>

                          <div>
                            <label className="text-xs font-semibold">
                              Upload Institution ID Card * (Photo or PDF)
                            </label>
                            <input
                              ref={idCardInputRef}
                              type="file"
                              accept="image/png,image/jpeg,image/webp,application/pdf,.png,.jpg,.jpeg,.webp,.pdf"
                              onChange={handleIdCardUpload}
                              className="hidden"
                            />
                            <div className="mt-1 flex flex-wrap items-center gap-2">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={uploadingIdCard}
                                onClick={() => idCardInputRef.current?.click()}
                              >
                                {uploadingIdCard ? (
                                  <>
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    Uploading...
                                  </>
                                ) : (
                                  <>
                                    <Upload className="h-3.5 w-3.5" />
                                    {idCardValue ? "Replace ID Card" : "Upload ID Card"}
                                  </>
                                )}
                              </Button>
                              {idCardValue && (
                                <>
                                  <a
                                    href={idCardValue}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 text-xs font-semibold text-violet-700 dark:text-cyan-400 hover:underline"
                                  >
                                    <FileBadge2 className="h-3.5 w-3.5" />
                                    Preview
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setValue("idCardUrl", "", { shouldDirty: true })
                                    }
                                    className="inline-flex items-center gap-1 text-xs text-rose-500 hover:underline cursor-pointer"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        {idCardValue &&
                          !/\.pdf(\?.*)?$/i.test(idCardValue) && (
                            <div className="flex items-center gap-3 pt-1">
                              <img
                                src={idCardValue}
                                alt="Uploaded Institution ID Card preview"
                                className="h-20 w-32 rounded-lg object-cover border border-slate-200 dark:border-slate-700 bg-white"
                              />
                              <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                                ID Card attached — Admin can open and verify it before approving your account.
                              </p>
                            </div>
                          )}
                        {idCardValue && /\.pdf(\?.*)?$/i.test(idCardValue) && (
                          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                            PDF ID Card attached — Admin can open and verify it before approving your account.
                          </p>
                        )}
                      </div>
                    )}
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
                  </>
                )}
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
    <Suspense fallback={<div className="min-h-screen grindit-gradient" />}>
      <RegisterContent />
    </Suspense>
  );
}
