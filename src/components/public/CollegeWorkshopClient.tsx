"use client";

import React, { useEffect, useState } from "react";
import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  GraduationCap,
  Lock,
  MailCheck,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { CollegeAutocompleteInput } from "@/components/ui/college-autocomplete";
import { useToast } from "@/components/ui/toast";
import { cn, formatDate } from "@/lib/utils";

export interface PublishedCollegeWorkshop {
  id: string;
  title: string;
  slug: string;
  workshop_date: string;
  days_count: number;
  days_label: string | null;
  schedule_details: string | null;
  members_going: string | null;
  venue_college: string | null;
  status: string;
}

const BRANCH_SUGGESTIONS = [
  "CSE",
  "CSE (AI & ML)",
  "CSE (Data Science)",
  "IT",
  "ECE",
  "EEE",
  "MECH",
  "CIVIL",
  "AIDS",
  "MCA / BCA",
];

export function CollegeWorkshopClient({
  workshops,
}: {
  workshops: PublishedCollegeWorkshop[];
}) {
  const { toast } = useToast();
  const [selectedWorkshopId, setSelectedWorkshopId] = useState<string>(
    workshops[0]?.id || ""
  );
  const [studentName, setStudentName] = useState("");
  const [email, setEmail] = useState("");
  const [collegeName, setCollegeName] = useState("");
  const [branch, setBranch] = useState("");

  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpInput, setOtpInput] = useState("");
  const [otpSentEmail, setOtpSentEmail] = useState("");
  const [verifiedEmail, setVerifiedEmail] = useState("");
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const [confirmation, setConfirmation] = useState<{
    workshopTitle: string;
    workshopDate: string;
    daysText: string;
    studentName: string;
    studentEmail: string;
    collegeName: string;
    branch: string;
    whatsappGroupLink: string | null;
  } | null>(null);

  const normalizedEmail = email.trim().toLowerCase();
  const isEmailVerified = Boolean(normalizedEmail && verifiedEmail === normalizedEmail);
  const isOtpSentForCurrent = Boolean(normalizedEmail && otpSentEmail === normalizedEmail);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const handleSendOtp = async () => {
    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      toast({
        type: "error",
        title: "Enter Valid Gmail",
        description: "Please enter a valid Gmail address before requesting an OTP.",
      });
      return;
    }
    setSendingOtp(true);
    setDevOtpHint(null);
    try {
      const res = await fetch("/api/college-workshops/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: normalizedEmail,
          fullName: studentName.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not send verification OTP");
      }
      setOtpSentEmail(normalizedEmail);
      setVerifiedEmail("");
      setOtpInput("");
      setCooldown(30);
      if (data.devOtpPreview) {
        setDevOtpHint(data.devOtpPreview);
      }
      toast({
        type: "success",
        title: "OTP Sent",
        description: data.message,
      });
    } catch (err) {
      toast({
        type: "error",
        title: "OTP Failed",
        description: err instanceof Error ? err.message : "Failed to send OTP",
      });
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otpInput.trim().length !== 6) {
      toast({
        type: "error",
        title: "Invalid OTP",
        description: "Enter the 6-digit OTP code sent to your Gmail.",
      });
      return;
    }
    setVerifyingOtp(true);
    try {
      const res = await fetch("/api/college-workshops/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: normalizedEmail,
          otp: otpInput.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.verified) {
        throw new Error(data.error || "Invalid OTP code");
      }
      setVerifiedEmail(normalizedEmail);
      setDevOtpHint(null);
      toast({
        type: "success",
        title: "Gmail Verified!",
        description: "Complete your College, Branch & Workshop details to join the WhatsApp group.",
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEmailVerified) {
      toast({
        type: "error",
        title: "Gmail Verification Required",
        description:
          "Verify your Gmail address via OTP before proceeding to complete registration.",
      });
      return;
    }
    if (!selectedWorkshopId) {
      toast({
        type: "error",
        title: "Select Workshop",
        description: "Please select a published college workshop.",
      });
      return;
    }
    if (!studentName.trim() || !collegeName.trim() || !branch.trim()) {
      toast({
        type: "error",
        title: "Required Details Missing",
        description: "Please fill Student Name, College Name, Branch, and Workshop Name.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/college-workshops/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workshopId: selectedWorkshopId,
          studentName: studentName.trim(),
          email: normalizedEmail,
          collegeName: collegeName.trim(),
          branch: branch.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Registration failed");
      }

      setConfirmation({
        workshopTitle: data.workshopTitle,
        workshopDate: data.workshopDate,
        daysText: data.daysText,
        studentName: data.studentName,
        studentEmail: data.studentEmail,
        collegeName: data.collegeName,
        branch: data.branch,
        whatsappGroupLink: data.whatsappGroupLink,
      });
      toast({
        type: "success",
        title: "College Workshop Registered!",
        description: "You can now join the official workshop WhatsApp group below.",
      });
    } catch (err) {
      toast({
        type: "error",
        title: "Registration Error",
        description: err instanceof Error ? err.message : "Unable to register",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (workshops.length === 0) {
    return (
      <Card className="p-8 text-center space-y-3">
        <Calendar className="h-10 w-10 text-violet-600 mx-auto opacity-80" />
        <h2 className="text-xl font-bold">No Published College Workshops Yet</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 max-w-lg mx-auto">
          College workshop titles and registration open automatically as soon as the
          Grindit Up Admin publishes an upcoming college workshop schedule.
        </p>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left Column: Published College Workshop Schedule */}
      <div className="lg:col-span-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold">Published Workshop Schedule</h2>
          <Badge variant="purple">{workshops.length} Active</Badge>
        </div>

        <div className="space-y-4">
          {workshops.map((w) => {
            const isSelected = w.id === selectedWorkshopId;
            const daysText =
              w.days_label?.trim() ||
              `${w.days_count || 1} ${Number(w.days_count || 1) === 1 ? "Day" : "Days"}`;

            return (
              <Card
                key={w.id}
                onClick={() => setSelectedWorkshopId(w.id)}
                className={cn(
                  "p-5 space-y-3 cursor-pointer transition-all border",
                  isSelected
                    ? "border-violet-600 ring-2 ring-violet-500/30 bg-violet-50/40 dark:bg-violet-950/20"
                    : "hover:border-slate-300 dark:hover:border-slate-700"
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="cyan">{daysText}</Badge>
                    <Badge variant={w.status === "completed" ? "success" : "purple"}>
                      {w.status.toUpperCase()}
                    </Badge>
                  </div>
                  <span className="text-xs font-semibold text-slate-500 inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {formatDate(w.workshop_date)}
                  </span>
                </div>

                <h3 className="text-lg font-bold">{w.title}</h3>

                {w.venue_college && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-violet-600 shrink-0" />
                    <span>{w.venue_college}</span>
                  </p>
                )}

                {w.members_going && (
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 p-3 text-xs space-y-1">
                    <p className="font-bold flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                      <Users className="h-3.5 w-3.5 text-cyan-600 shrink-0" />
                      Members Going
                    </p>
                    <p className="text-slate-600 dark:text-slate-400">{w.members_going}</p>
                  </div>
                )}

                {w.schedule_details && (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs space-y-1">
                    <p className="font-bold flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                      <Clock className="h-3.5 w-3.5 text-violet-600 shrink-0" />
                      Workshop Schedule
                    </p>
                    <p className="text-slate-600 dark:text-slate-400 whitespace-pre-line">
                      {w.schedule_details}
                    </p>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </div>

      {/* Right Column: Registration Form / Confirmation */}
      <div className="lg:col-span-7">
        <Card className="p-6 sm:p-8 shadow-xl space-y-5">
          {confirmation ? (
            <div className="space-y-5 text-center py-4">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-300">
                <CheckCircle2 className="h-8 w-8" />
              </div>

              <div className="space-y-1.5">
                <Badge variant="success">Registration Completed</Badge>
                <h2 className="text-2xl font-extrabold">{confirmation.workshopTitle}</h2>
                <p className="text-xs text-slate-500">
                  {formatDate(confirmation.workshopDate)} &bull; {confirmation.daysText}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-4 text-left text-xs space-y-1.5 max-w-md mx-auto">
                <p>
                  <strong>Student Name:</strong> {confirmation.studentName}
                </p>
                <p>
                  <strong>Verified Gmail:</strong>{" "}
                  <span className="font-mono">{confirmation.studentEmail}</span>
                </p>
                <p>
                  <strong>College:</strong> {confirmation.collegeName}
                </p>
                <p>
                  <strong>Branch:</strong> {confirmation.branch}
                </p>
                <p className="pt-1 text-emerald-700 dark:text-emerald-400 font-medium">
                  Your workshop certificate will be emailed to {confirmation.studentEmail}{" "}
                  once the workshop is completed.
                </p>
              </div>

              <div className="space-y-3 max-w-md mx-auto pt-1">
                {confirmation.whatsappGroupLink ? (
                  <a
                    href={confirmation.whatsappGroupLink}
                    target="_blank"
                    rel="noreferrer"
                    className="block"
                  >
                    <Button
                      size="lg"
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
                    >
                      <MessageCircle className="h-4 w-4" />
                      Join Workshop WhatsApp Group
                      <ExternalLink className="h-4 w-4" />
                    </Button>
                  </a>
                ) : (
                  <p className="text-xs text-amber-600 dark:text-amber-400">
                    WhatsApp group invite link will be shared by Admin shortly.
                  </p>
                )}

                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    setConfirmation(null);
                    setVerifiedEmail("");
                    setOtpSentEmail("");
                    setOtpInput("");
                  }}
                >
                  Register Another Student
                </Button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <Badge variant="purple">Step 1: Verify Gmail &rarr; Step 2: Join WhatsApp</Badge>
                <h2 className="text-xl font-extrabold mt-2">
                  Student College Workshop Form
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Enter your exact name and verify your Gmail via OTP to receive your
                  workshop certificate after completion.
                </p>
              </div>

              <div>
                <label className="text-xs font-semibold">
                  Student Name (Printed on Certificate) *
                </label>
                <Input
                  required
                  placeholder="Enter your full name"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold">
                    Gmail Address (Certificate emailed after completion) *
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
                    required
                    type="email"
                    placeholder="yourname@gmail.com"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (verifiedEmail) setVerifiedEmail("");
                      if (otpSentEmail) setOtpSentEmail("");
                      if (otpInput) setOtpInput("");
                      setDevOtpHint(null);
                    }}
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    variant={isEmailVerified ? "outline" : "cyan"}
                    size="md"
                    disabled={sendingOtp || cooldown > 0 || !normalizedEmail}
                    onClick={handleSendOtp}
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

                {isOtpSentForCurrent && !isEmailVerified && (
                  <div className="rounded-xl border border-cyan-200 dark:border-cyan-800 bg-cyan-50/70 dark:bg-cyan-950/30 p-3 space-y-2">
                    <p className="text-xs font-semibold text-cyan-900 dark:text-cyan-200 flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
                      Enter the 6-digit OTP sent to {normalizedEmail}
                    </p>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <Input
                        maxLength={6}
                        inputMode="numeric"
                        placeholder="6-digit OTP"
                        value={otpInput}
                        onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ""))}
                        className="tracking-widest font-mono font-bold text-center sm:w-44"
                      />
                      <Button
                        type="button"
                        variant="primary"
                        size="md"
                        disabled={verifyingOtp || otpInput.trim().length !== 6}
                        onClick={handleVerifyOtp}
                      >
                        {verifyingOtp ? "Verifying..." : "Verify OTP"}
                      </Button>
                    </div>
                    {devOtpHint && (
                      <p className="text-[11px] font-mono text-amber-700 dark:text-amber-300">
                        Local Dev Preview OTP (localhost only):{" "}
                        <strong>{devOtpHint}</strong>
                      </p>
                    )}
                  </div>
                )}
              </div>

              {!isEmailVerified ? (
                <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
                  <Lock className="h-4 w-4 shrink-0" />
                  <span>
                    Verify your Gmail via OTP above before filling College Name, Branch &amp;
                    Workshop selection.
                  </span>
                </div>
              ) : (
                <div className="space-y-4 pt-1 border-t border-slate-100 dark:border-slate-800">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-semibold flex items-center gap-1">
                        <Building2 className="h-3.5 w-3.5 text-violet-600" />
                        College Name *
                      </label>
                      <CollegeAutocompleteInput
                        required
                        placeholder="Type college name to search..."
                        value={collegeName}
                        onChange={setCollegeName}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold flex items-center gap-1">
                        <GraduationCap className="h-3.5 w-3.5 text-violet-600" />
                        Branch *
                      </label>
                      <Input
                        required
                        list="college-workshop-branches"
                        placeholder="e.g. CSE / ECE / AI & ML"
                        value={branch}
                        onChange={(e) => setBranch(e.target.value)}
                        className="mt-1"
                      />
                      <datalist id="college-workshop-branches">
                        {BRANCH_SUGGESTIONS.map((b) => (
                          <option key={b} value={b} />
                        ))}
                      </datalist>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold">
                      Workshop Name (Published by Admin) *
                    </label>
                    <Select
                      required
                      value={selectedWorkshopId}
                      onChange={(e) => setSelectedWorkshopId(e.target.value)}
                      className="mt-1"
                    >
                      {workshops.map((w) => {
                        const daysText =
                          w.days_label?.trim() ||
                          `${w.days_count || 1} ${Number(w.days_count || 1) === 1 ? "Day" : "Days"}`;
                        return (
                          <option key={w.id} value={w.id}>
                            {w.title} ({formatDate(w.workshop_date)} • {daysText})
                          </option>
                        );
                      })}
                    </Select>
                  </div>

                  <Button type="submit" disabled={submitting} size="lg" className="w-full">
                    <MessageCircle className="h-4 w-4" />
                    {submitting
                      ? "Completing Registration..."
                      : "Complete Registration & Join WhatsApp Group →"}
                  </Button>
                </div>
              )}
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
