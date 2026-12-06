"use client";

import React, { useState } from "react";
import { Mail, MapPin, Phone, Send } from "lucide-react";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

export default function ContactPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    subject: "",
    message: "",
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send message");
      toast({
        type: "success",
        title: "Message Received",
        description: data.message,
      });
      setForm({ name: "", email: "", phone: "", subject: "", message: "" });
    } catch (err) {
      toast({
        type: "error",
        title: "Submission Error",
        description: err instanceof Error ? err.message : "Try again",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
      <div className="lg:col-span-5 space-y-6">
        <Badge variant="cyan">Contact Grindit Up</Badge>
        <h1 className="text-4xl font-extrabold tracking-tight">
          We&apos;d Love to Hear From You
        </h1>
        <p className="text-slate-600 dark:text-slate-400">
          Questions about admissions, college partnerships, internships, or certificate
          verification? Send us a message directly.
        </p>

        <Card className="p-6 space-y-4">
          <div className="flex items-start gap-3">
            <MapPin className="h-5 w-5 text-violet-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-sm">Grindit Up HQ</p>
              <p className="text-xs text-slate-500">
                Indiranagar Tech Hub, 100 Feet Rd, Bengaluru 560038
              </p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Mail className="h-5 w-5 text-cyan-500 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-sm">Admissions & Support</p>
              <p className="text-xs text-slate-500">admissions@grinditup.edu</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Phone className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-sm">Helpline</p>
              <p className="text-xs text-slate-500">+91 80 4123 9000</p>
            </div>
          </div>
        </Card>
      </div>

      <Card className="lg:col-span-7 p-6 sm:p-8">
        <form onSubmit={handleSubmit} className="space-y-4">
          <h2 className="text-xl font-bold">Send a Message</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold">Full Name *</label>
              <Input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Your full name"
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-semibold">Email *</label>
              <Input
                required
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@gmail.com"
                className="mt-1"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold">Phone</label>
              <Input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 98765 43210"
                className="mt-1"
              />
            </div>
            <div>
              <label className="text-xs font-semibold">Subject *</label>
              <Input
                required
                value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })}
                placeholder="Course inquiry / Partnership"
                className="mt-1"
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold">Message *</label>
            <Textarea
              required
              rows={5}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              placeholder="Tell us how we can help..."
              className="mt-1"
            />
          </div>
          <Button type="submit" disabled={loading} size="lg" className="w-full sm:w-auto">
            <Send className="h-4 w-4" />
            {loading ? "Sending..." : "Submit Message"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
