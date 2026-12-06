"use client";

import React, { useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  MessageCircle,
  Users,
  X,
} from "lucide-react";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  const [confirmation, setConfirmation] = useState<{
    workshopTitle: string;
    participantName: string;
    participantEmail: string;
    whatsappGroupLink: string | null;
    meetingLink: string | null;
  } | null>(null);

  const openModal = (w: PublicWorkshopItem) => {
    setSelectedWorkshop(w);
    setConfirmation(null);
  };

  const submitRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWorkshop) return;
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
                <div>
                  <label className="text-xs font-semibold">
                    Email / Gmail Address (Certificate sent here) *
                  </label>
                  <Input
                    required
                    type="email"
                    placeholder="yourname@gmail.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="mt-1"
                  />
                </div>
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
                    <Input
                      placeholder="College / Institute"
                      value={form.collegeName}
                      onChange={(e) => setForm({ ...form, collegeName: e.target.value })}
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
                  <Button type="submit" disabled={submitting} className="flex-1">
                    {submitting ? "Registering..." : "Confirm Registration →"}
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
