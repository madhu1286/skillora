import React from "react";
import { CheckCircle2, Compass, Eye, ShieldCheck, Target } from "lucide-react";
import { getPublicHomeData } from "@/services/public-data";
import { Badge, Card } from "@/components/ui/card";
import type { LeadershipProfile } from "@/types";

export const dynamic = "force-dynamic";

export default async function AboutPage() {
  const data = await getPublicHomeData();
  const about = (data.cms.about || {}) as {
    summary?: string;
    mission?: string;
    vision?: string;
    goals?: string[];
    whyChoose?: Array<{ title: string; description: string }>;
  };
  const leadership = (data.cms.leadership || []) as LeadershipProfile[];

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-16">
      <section className="max-w-3xl space-y-4">
        <Badge variant="purple">About Skillora</Badge>
        <h1 className="text-4xl font-extrabold tracking-tight">
          Learn Skills. Build Careers. Shape Your Future.
        </h1>
        <p className="text-lg text-slate-600 dark:text-slate-400 leading-relaxed">
          {about.summary}
        </p>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="p-6 space-y-3">
          <Target className="h-8 w-8 text-violet-600" />
          <h2 className="text-xl font-bold">Our Mission</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {about.mission}
          </p>
        </Card>
        <Card className="p-6 space-y-3">
          <Eye className="h-8 w-8 text-cyan-500" />
          <h2 className="text-xl font-bold">Our Vision</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {about.vision}
          </p>
        </Card>
        <Card className="p-6 space-y-3">
          <Compass className="h-8 w-8 text-emerald-500" />
          <h2 className="text-xl font-bold">Our Goals</h2>
          <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
            {(about.goals || []).map((g) => (
              <li key={g} className="flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>{g}</span>
              </li>
            ))}
          </ul>
        </Card>
      </section>

      <section className="space-y-6">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-violet-600" />
          <h2 className="text-2xl font-extrabold">Why Choose Skillora</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {(about.whyChoose || []).map((w) => (
            <Card key={w.title} className="p-5">
              <h3 className="font-bold text-base text-violet-700 dark:text-cyan-400">
                {w.title}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
                {w.description}
              </p>
            </Card>
          ))}
        </div>
      </section>

      <section className="space-y-6">
        <h2 className="text-2xl font-extrabold">Leadership & Academic Council</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {leadership.map((l) => (
            <Card key={l.id} className="p-6 flex items-start gap-4">
              <img
                src={l.imageUrl}
                alt={l.name}
                className="h-14 w-14 rounded-2xl object-cover shrink-0"
              />
              <div>
                <Badge variant="cyan" className="mb-1">
                  {l.roleTitle}
                </Badge>
                <h3 className="font-bold">{l.name}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  {l.bio}
                </p>
              </div>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
