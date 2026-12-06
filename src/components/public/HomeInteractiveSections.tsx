"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Award,
  Briefcase,
  Calendar,
  CheckCircle2,
  GraduationCap,
  Layers,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
} from "lucide-react";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { HomepageGalleryItem, HomepageTestimonial } from "@/types";

export function HeroBanner({
  headline,
  description,
  announcement,
  stats,
}: {
  headline: string;
  description: string;
  announcement: string;
  stats: {
    studentsTrained: number;
    certificatesIssued: number;
    collegeCollaborations: number;
  };
}) {
  return (
    <section className="relative overflow-hidden grindit-gradient text-white">
      <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#22d3ee_1px,transparent_1px)] [background-size:24px_24px]" />
      <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="lg:col-span-7 space-y-6"
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-500/10 px-4 py-1.5 text-xs font-semibold text-cyan-200">
            <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
            {announcement}
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.08]">
            {headline}
          </h1>

          <p className="text-base sm:text-lg text-slate-200 max-w-2xl leading-relaxed">
            {description}
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link href="/courses">
              <Button variant="cyan" size="lg">
                Explore Courses
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/internships">
              <Button
                variant="outline"
                size="lg"
                className="border-white/30 text-white hover:bg-white/10"
              >
                Explore Internships
              </Button>
            </Link>
            <Link href="/register">
              <Button
                variant="primary"
                size="lg"
                className="bg-violet-600 hover:bg-violet-500"
              >
                Join Grindit Up
              </Button>
            </Link>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-6 border-t border-white/15 max-w-lg">
            <div>
              <p className="text-2xl font-extrabold text-cyan-300">
                {stats.studentsTrained}+
              </p>
              <p className="text-xs text-slate-300">Active Learners</p>
            </div>
            <div>
              <p className="text-2xl font-extrabold text-cyan-300">75%</p>
              <p className="text-xs text-slate-300">Exam Mastery Bar</p>
            </div>
            <div>
              <p className="text-2xl font-extrabold text-cyan-300">
                {stats.collegeCollaborations}+
              </p>
              <p className="text-xs text-slate-300">Partner Colleges</p>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.55, delay: 0.1 }}
          className="lg:col-span-5"
        >
          <div className="rounded-3xl border border-white/15 bg-slate-950/60 backdrop-blur-xl p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
                  Integrated Career Ecosystem
                </p>
                <h3 className="text-lg font-bold mt-0.5">
                  From Learning to Verified Hiring
                </h3>
              </div>
              <ShieldCheck className="h-8 w-8 text-cyan-400" />
            </div>

            <div className="space-y-3">
              {[
                {
                  icon: <Layers className="h-4 w-4 text-violet-400" />,
                  title: "Structured Modules + 3-Level Practice Quizzes",
                  sub: "Video lectures, PDFs, labs, and 75% proctored main exams",
                },
                {
                  icon: <Users className="h-4 w-4 text-cyan-400" />,
                  title: "Dedicated Faculty Mentors",
                  sub: "Assignment reviews, remarks, and 1:1 booked slots",
                },
                {
                  icon: <Briefcase className="h-4 w-4 text-emerald-400" />,
                  title: "Short & Long-Term Internships",
                  sub: "Apply, ship capstone sprints, and build your public portfolio",
                },
                {
                  icon: <Award className="h-4 w-4 text-amber-400" />,
                  title: "QR-Verified PDF Certificates",
                  sub: "Tamper-evident SKL IDs emailed straight to your Gmail",
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-3.5"
                >
                  <div className="rounded-xl bg-slate-900 p-2 shrink-0">
                    {item.icon}
                  </div>
                  <div>
                    <p className="text-sm font-semibold">{item.title}</p>
                    <p className="text-xs text-slate-300 mt-0.5">{item.sub}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between rounded-xl bg-cyan-500/15 border border-cyan-400/25 px-4 py-2.5 text-xs">
              <span className="text-cyan-200 font-medium">
                Sample Verified ID: <code className="font-mono font-bold">SKL-2026-00001</code>
              </span>
              <Link
                href="/verify/SKL-2026-00001"
                className="font-bold text-cyan-300 hover:underline"
              >
                Verify Live →
              </Link>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

export function InternshipShowcase({
  internships,
}: {
  internships: Array<{
    id: string;
    title: string;
    slug: string;
    description: string;
    category: string;
    internship_type: string;
    duration: string;
    fee_amount: string;
    seats_total: number;
    seats_filled: number;
    required_skills: string[];
  }>;
}) {
  const [filter, setFilter] = useState<string>("all");
  const tabs = [
    { key: "all", label: "All Internships" },
    { key: "short_term", label: "Short-Term" },
    { key: "long_term", label: "Long-Term" },
    { key: "online", label: "Online" },
    { key: "project_based", label: "Project-Based" },
  ];

  const visible =
    filter === "all"
      ? internships
      : internships.filter((i) => i.internship_type === filter);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key)}
            className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              filter === tab.key
                ? "bg-violet-600 text-white"
                : "bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-300 dark:hover:bg-slate-700"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {visible.map((item) => (
          <Card key={item.id} className="hover:shadow-lg transition-shadow">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <Badge variant="purple" className="mb-2">
                    {item.internship_type.replace("_", " ").toUpperCase()}
                  </Badge>
                  <h3 className="text-lg font-bold">{item.title}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {item.category} • {item.duration}
                  </p>
                </div>
                <span className="text-sm font-extrabold text-cyan-600 dark:text-cyan-400">
                  {formatCurrency(item.fee_amount)}
                </span>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {item.description}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(item.required_skills || []).map((sk) => (
                  <span
                    key={sk}
                    className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-xs"
                  >
                    {sk}
                  </span>
                ))}
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <span className="text-slate-500">
                  Seats: {item.seats_filled}/{item.seats_total} filled
                </span>
                <Link href="/internships">
                  <Button size="sm" variant="outline">
                    Apply in Portal →
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function GallerySection({ items }: { items: HomepageGalleryItem[] }) {
  const [cat, setCat] = useState<string>("All");
  const categories = [
    "All",
    "Workshops",
    "Internships",
    "Student Activities",
    "Events",
    "Guest Lectures",
    "Achievements",
  ];
  const filtered =
    cat === "All" ? items : items.filter((g) => g.category === cat);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {categories.map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
              cat === c
                ? "bg-cyan-500 text-slate-950"
                : "bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((item) => (
          <div
            key={item.id}
            className="group relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-900"
          >
            <img
              src={item.imageUrl}
              alt={item.title}
              className="h-56 w-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/30 to-transparent" />
            <div className="absolute bottom-4 left-4 right-4 text-white">
              <Badge variant="cyan" className="mb-1.5">
                {item.category}
              </Badge>
              <h4 className="font-bold text-sm">{item.title}</h4>
              <p className="text-xs text-slate-300 mt-0.5">{item.caption}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TestimonialsRow({ items }: { items: HomepageTestimonial[] }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {items.map((t) => (
        <Card key={t.id} className="p-6 flex flex-col justify-between">
          <div>
            <div className="flex gap-1 text-amber-400 mb-3">
              {Array.from({ length: t.rating }).map((_, idx) => (
                <Star key={idx} className="h-4 w-4 fill-current" />
              ))}
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed italic">
              &ldquo;{t.quote}&rdquo;
            </p>
          </div>
          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-3">
            <img
              src={t.avatarUrl}
              alt={t.name}
              className="h-10 w-10 rounded-full object-cover"
            />
            <div>
              <p className="text-sm font-bold">{t.name}</p>
              <p className="text-xs text-slate-500">
                {t.role} • {t.course}
              </p>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}

export function WorkshopsPreview({
  workshops,
}: {
  workshops: Array<{
    id: string;
    title: string;
    speaker_name: string;
    speaker_role: string | null;
    workshop_date: string;
    duration_minutes: number;
    mode: string;
    seat_limit: number;
    fee_amount: string;
  }>;
}) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      {workshops.map((w) => (
        <Card key={w.id} className="p-6 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Badge variant="cyan">{w.mode.toUpperCase()}</Badge>
              <span className="text-sm font-bold text-violet-700 dark:text-cyan-400">
                {formatCurrency(w.fee_amount)}
              </span>
            </div>
            <h3 className="text-lg font-bold">{w.title}</h3>
            <p className="text-xs text-slate-500">
              Speaker: <strong className="text-slate-800 dark:text-slate-200">{w.speaker_name}</strong>
              {w.speaker_role ? ` (${w.speaker_role})` : ""}
            </p>
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <Calendar className="h-4 w-4 text-violet-600" />
              <span>
                {formatDate(w.workshop_date)} • {w.duration_minutes} mins • {w.seat_limit} seats
              </span>
            </div>
          </div>
          <Link href="/workshops" className="mt-5">
            <Button variant="outline" size="sm" className="w-full">
              Register for Workshop
            </Button>
          </Link>
        </Card>
      ))}
    </div>
  );
}

export function AchievementsGrid({
  stats,
}: {
  stats: {
    studentsTrained: number;
    coursesCompleted: number;
    internshipsCompleted: number;
    certificatesIssued: number;
    collegeCollaborations: number;
  };
}) {
  const cards = [
    { label: "Students Trained", value: stats.studentsTrained, icon: <Users className="h-6 w-6" /> },
    { label: "Courses Completed", value: stats.coursesCompleted, icon: <CheckCircle2 className="h-6 w-6" /> },
    { label: "Internships Completed", value: stats.internshipsCompleted, icon: <Briefcase className="h-6 w-6" /> },
    { label: "Certificates Issued", value: stats.certificatesIssued, icon: <Award className="h-6 w-6" /> },
    { label: "College Collaborations", value: stats.collegeCollaborations, icon: <GraduationCap className="h-6 w-6" /> },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
      {cards.map((c) => (
        <div
          key={c.label}
          className="rounded-2xl border border-white/15 bg-white/10 backdrop-blur-md p-5 text-center text-white"
        >
          <div className="mx-auto mb-2 inline-flex rounded-xl bg-cyan-500/20 p-2.5 text-cyan-300">
            {c.icon}
          </div>
          <p className="text-3xl font-extrabold">{c.value}</p>
          <p className="text-xs text-slate-200 mt-1">{c.label}</p>
        </div>
      ))}
    </div>
  );
}
