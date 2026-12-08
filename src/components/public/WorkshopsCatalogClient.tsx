"use client";

import React, { useEffect, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  Lock,
  MailCheck,
  MessageCircle,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CollegeAutocompleteInput } from "@/components/ui/college-autocomplete";
import { useToast } from "@/components/ui/toast";
import { formatCurrency, formatDate } from "@/lib/utils";

export interface PublicWorkshopItem {
  id: string;
  title: string;
  slug: string;
  description: string;
  speaker_name: string;
  speaker_role: string | null;
  workshop_date: string;
  duration_minutes: number;
  mode: string;
  seat_limit: number;
  fee_amount: string;
  whatsapp_group_link?: string | null;
  status: string;
}

export function WorkshopsCatalogClient({
  workshops,
}: {
  workshops: PublicWorkshopItem[];
}) {
  const { toast } = useToast();
  const [selectedWorkshop, setSelectedWorkshop] = useState<PublicWorkshopItem | null>(null);
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    collegeName: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpInput, setOtpInput] = useState("");
  const [otpSentEmail, setOtpSentEmail] = useState("");
  const [verifiedEmail, setVerifiedEmail] = useState("");
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [confirmation, setConfirmation] = useState<{
    workshopTitle: string;
    participantName: string;
    participantEmail: string;
    whatsappGroupLink: string | null;
    meetingLink: string | null;
  } | null>(null);

  const normalizedEmail = form.email.trim().toLowerCase();
  const isEmailVerified = Boolean(normalizedEmail && verifiedEmail === normalizedEmail);
  const isOtpSentForCurrent = Boolean(normalizedEmail && otpSentEmail === normalizedEmail);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const openModal = (w: PublicWorkshopItem) => {
    setSelectedWorkshop(w);
    setConfirmation(null);
    setOtpInput("");
    setOtpSentEmail("");
    setVerifiedEmail("");
    setDevOtpHint(null);
  };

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
      const res = await fetch("/api/workshops/send-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: normalizedEmail,
          fullName: form.fullName.trim(),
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
      const res = await fetch("/api/workshops/verify-otp", {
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
        description: "You can now confirm your workshop registration.",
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

  const submitRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWorkshop) return;
    if (!isEmailVerified) {
      toast({
        type: "error",
        title: "Gmail Verification Required",
        description:
          "Please verify your Gmail address with the 6-digit OTP before confirming registration.",
      });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/workshops/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workshopId: selectedWorkshop.id,
          fullName: form.fullName,
          email: form.email,
          phone: form.phone,
          collegeName: form.collegeName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          type: "error",
          title: "Registration Failed",
          description: data.error || "Please check your details and try again.",
        });
        return;
      }
      setConfirmation({
        workshopTitle: data.workshopTitle,
        participantName: data.participantName,
        participantEmail: data.participantEmail,
        whatsappGroupLink: data.whatsappGroupLink,
        meetingLink: data.meetingLink,
      });
      toast({
        type: "success",
        title: "Workshop Registered!",
        description: `Details saved for ${data.participantName}.`,
      });
    } catch {
      toast({
        type: "error",
        title: "Network Error",
        description: "Unable to complete workshop registration.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {workshops.map((w) => (
          <Card key={w.id} className="p-6 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Badge variant="cyan">{w.mode.toUpperCase()}</Badge>
                <span className="font-extrabold text-violet-700 dark:text-cyan-400">
                  {formatCurrency(w.fee_amount)}
                </span>
              </div>
              <h2 className="text-xl font-bold">{w.title}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {w.description}
              </p>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-3 text-xs space-y-1">
                <p className="font-semibold">Speaker: {w.speaker_name}</p>
                {w.speaker_role && <p className="text-slate-500">{w.speaker_role}</p>}
              </div>
              <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  {formatDate(w.workshop_date)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  {w.duration_minutes} mins
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  {w.seat_limit} seats
                </span>
              </div>
            </div>
            <Button variant="primary" className="w-full" onClick={() => openModal(w)}>
              Register Now →
            </Button>
          </Card>
        ))}
      </div>

      {selectedWorkshop && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Workshop Registration"
        >
          <Card className="w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <Badge variant="cyan">Direct Workshop Registration</Badge>
                <h3 className="text-lg font-extrabold mt-1">{selectedWorkshop.title}</h3>
                <p className="text-xs text-slate-500">
                  No account login needed — enter your exact name for your certificate.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedWorkshop(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {confirmation ? (
              <div className="space-y-4 text-center py-2">
                <CheckCircle2 className="h-12 w-12 text-emerald-500 mx-auto" />
                <div className="space-y-1">
                  <h4 className="text-lg font-bold">Registration Confirmed!</h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Registered as <strong>{confirmation.participantName}</strong> (
                    <span className="font-mono">{confirmation.participantEmail}</span>).
                  </p>
                  <p className="text-xs text-slate-500">
                    Your certificate will be emailed to{" "}
                    <strong>{confirmation.participantEmail}</strong> once approved by the Admin
                    after workshop completion.
                  </p>
                </div>

                <div className="space-y-2 pt-2">
                  {confirmation.whatsappGroupLink && (
                    <a
                      href={confirmation.whatsappGroupLink}
                      target="_blank"
                      rel="noreferrer"
                      className="block"
                    >
                      <Button className="w-full bg-emerald-600 hover:bg-emerald-700 text-white">
                        <MessageCircle className="h-4 w-4" />
                        Join Workshop WhatsApp Group
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Button>
                    </a>
                  )}
                  {confirmation.meetingLink && (
                    <a
                      href={confirmation.meetingLink}
                      target="_blank"
                      rel="noreferrer"
                      className="block"
                    >
                      <Button variant="outline" className="w-full">
                        Workshop Session Link <ExternalLink className="h-3.5 w-3.5" />
                      </Button>
                    </a>
                  )}
                  <Button
                    variant="ghost"
                    className="w-full"
                    onClick={() => setSelectedWorkshop(null)}
                  >
                    Done
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={submitRegistration} className="space-y-3">
                <div>
                  <label className="text-xs font-semibold">
                    Exact Student Name (Printed on Certificate) *
                  </label>
                  <Input
                    required
                    placeholder="e.g. Gopi Jai Deep Sai"
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold">
                      Email / Gmail Address (Certificate sent here) *
                    </label>
                    {isEmailVerified && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 text-[10px] font-bold">
                        <MailCheck className="h-3 w-3" />
                        Gmail Verified
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Input
                      required
                      type="email"
                      placeholder="yourname@gmail.com"
                      value={form.email}
                      onChange={(e) => {
                        setForm({ ...form, email: e.target.value });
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
                      <div className="flex gap-2">
                        <Input
                          maxLength={6}
                          inputMode="numeric"
                          placeholder="6-digit OTP"
                          value={otpInput}
                          onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ""))}
                          className="tracking-widest font-mono font-bold text-center flex-1"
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
                          Local Dev Preview OTP (localhost only): <strong>{devOtpHint}</strong>
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {!isEmailVerified && (
                  <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 p-2.5 text-[11px] text-amber-800 dark:text-amber-200 flex items-center gap-2">
                    <Lock className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Verify your Gmail OTP above to unlock confirmation and receive your certificate.
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-semibold">Phone (Optional)</label>
                    <Input
                      placeholder="Phone number"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold">College (Optional)</label>
                    <CollegeAutocompleteInput
                      placeholder="Type college name..."
                      value={form.collegeName}
                      onChange={(val) => setForm({ ...form, collegeName: val })}
                      className="mt-1"
                    />
                  </div>
                </div>
                <div className="flex gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={() => setSelectedWorkshop(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={submitting || !isEmailVerified}
                    className="flex-1"
                  >
                    {submitting
                      ? "Registering..."
                      : isEmailVerified
                      ? "Confirm Registration →"
                      : "Verify Gmail First"}
                  </Button>
                </div>
              </form>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
