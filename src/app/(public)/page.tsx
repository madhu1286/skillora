import React from "react";
import Link from "next/link";
import { CheckCircle2, Compass, Eye, Target } from "lucide-react";
import { getPublicHomeData } from "@/services/public-data";
import { CourseCard } from "@/components/courses/CourseCard";
import {
  AchievementsGrid,
  GallerySection,
  HeroBanner,
  InternshipShowcase,
  TestimonialsRow,
  WorkshopsPreview,
} from "@/components/public/HomeInteractiveSections";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type {
  HomepageGalleryItem,
  HomepageTestimonial,
  LeadershipProfile,
} from "@/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const data = await getPublicHomeData();

  const brand = (data.cms.brand || {}) as {
    heroHeadline?: string;
    heroDescription?: string;
    announcementBanner?: string;
  };
  const about = (data.cms.about || {}) as {
    summary?: string;
    mission?: string;
    vision?: string;
    goals?: string[];
    whyChoose?: Array<{ title: string; description: string }>;
  };
  const leadership = (data.cms.leadership || []) as LeadershipProfile[];
  const gallery = (data.cms.gallery || []) as HomepageGalleryItem[];
  const testimonials = (data.cms.testimonials || []) as HomepageTestimonial[];

  return (
    <div>
      {/* 1. Hero Section */}
      <HeroBanner
        headline={brand.heroHeadline || "Unlock Your Potential with Skillora"}
        description={
          brand.heroDescription ||
          "Learn industry-ready skills, gain real-world experience through internships, connect with expert mentors and build your future."
        }
        announcement={
          brand.announcementBanner ||
          "Summer 2026 Cohort & Internship Registrations Now Open"
        }
        stats={data.stats}
      />

      {/* 2. About Section */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <Badge variant="purple">About Skillora</Badge>
          <h2 className="text-3xl font-extrabold mt-3 tracking-tight">
            Built for Real Skills, Mentorship, and Verified Outcomes
          </h2>
          <p className="text-slate-600 dark:text-slate-400 mt-3 leading-relaxed">
            {about.summary}
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="p-6">
            <Target className="h-7 w-7 text-violet-600 mb-3" />
            <h3 className="font-bold text-lg">Our Mission</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
              {about.mission}
            </p>
          </Card>
          <Card className="p-6">
            <Eye className="h-7 w-7 text-cyan-500 mb-3" />
            <h3 className="font-bold text-lg">Our Vision</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
              {about.vision}
            </p>
          </Card>
          <Card className="p-6">
            <Compass className="h-7 w-7 text-emerald-500 mb-3" />
            <h3 className="font-bold text-lg">Our Goals</h3>
            <ul className="mt-2 space-y-1.5 text-sm text-slate-600 dark:text-slate-400">
              {(about.goals || []).map((g) => (
                <li key={g} className="flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>{g}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {(about.whyChoose || []).map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5"
            >
              <h4 className="font-bold text-sm text-violet-700 dark:text-cyan-400">
                {item.title}
              </h4>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Courses Section */}
      <section className="bg-slate-100/70 dark:bg-slate-900/40 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <Badge variant="cyan">Admin-Approved Curriculum</Badge>
              <h2 className="text-3xl font-extrabold mt-2">
                Featured Courses & Skill Programs
              </h2>
            </div>
            <Link href="/courses">
              <Button variant="outline">View All Courses →</Button>
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {data.courses.slice(0, 6).map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        </div>
      </section>

      {/* 4. Internships Section */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <Badge variant="purple">Industry Experience</Badge>
            <h2 className="text-3xl font-extrabold mt-2">
              Short-Term, Long-Term & Project Internships
            </h2>
          </div>
          <Link href="/internships">
            <Button variant="outline">Explore All Internships →</Button>
          </Link>
        </div>
        <InternshipShowcase internships={data.internships} />
      </section>

      {/* 5. Workshops Section */}
      <section className="bg-slate-100/70 dark:bg-slate-900/40 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <Badge variant="cyan">Live Masterclasses</Badge>
              <h2 className="text-3xl font-extrabold mt-2">Upcoming Workshops</h2>
            </div>
            <Link href="/workshops">
              <Button variant="outline">All Workshops →</Button>
            </Link>
          </div>
          <WorkshopsPreview workshops={data.workshops} />
        </div>
      </section>

      {/* 6. Mentors Section */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <Badge variant="purple">Guidance & Code Reviews</Badge>
            <h2 className="text-3xl font-extrabold mt-2">Expert Mentors</h2>
          </div>
          <Link href="/mentors">
            <Button variant="outline">Meet All Mentors →</Button>
          </Link>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {data.mentors.map((m) => (
            <Card key={m.id} className="p-6 space-y-4">
              <div className="flex items-center gap-4">
                <img
                  src={
                    m.photo_url ||
                    `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(m.display_name)}`
                  }
                  alt={m.display_name}
                  className="h-14 w-14 rounded-2xl object-cover"
                />
                <div>
                  <h3 className="font-bold text-lg">{m.display_name}</h3>
                  <p className="text-xs text-violet-700 dark:text-cyan-400 font-semibold">
                    {m.qualification}
                  </p>
                  <p className="text-xs text-slate-500">
                    {m.experience_years}+ years experience
                  </p>
                </div>
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {m.specialization}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(m.courses_handled || []).slice(0, 3).map((ch) => (
                  <Badge key={ch} variant="default">
                    {ch}
                  </Badge>
                ))}
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* 7. Founders and Leadership Section (6 Separate Editable Blocks) */}
      <section className="bg-slate-100/70 dark:bg-slate-900/40 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <Badge variant="purple">Leadership Team</Badge>
            <h2 className="text-3xl font-extrabold mt-2">
              Founders & Academic Leadership
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
              Managed directly through the Skillora Admin CMS.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {leadership.map((leader) => (
              <Card key={leader.id} className="p-6 flex items-start gap-4">
                <img
                  src={leader.imageUrl}
                  alt={leader.name}
                  className="h-16 w-16 rounded-2xl object-cover shrink-0 border border-slate-200 dark:border-slate-700"
                />
                <div>
                  <Badge variant="cyan" className="mb-1.5">
                    {leader.roleTitle}
                  </Badge>
                  <h3 className="font-bold text-base">{leader.name}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
                    {leader.bio}
                  </p>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Achievements Section (Real DB Stats) */}
      <section id="achievements" className="skillora-gradient py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center text-white mb-10">
            <Badge variant="cyan">Live Platform Metrics</Badge>
            <h2 className="text-3xl font-extrabold mt-2">
              Skillora Impact & Achievements
            </h2>
          </div>
          <AchievementsGrid stats={data.stats} />
        </div>
      </section>

      {/* 9. Gallery Section */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-8">
          <Badge variant="purple">Campus & Community</Badge>
          <h2 className="text-3xl font-extrabold mt-2">Skillora Gallery</h2>
        </div>
        <GallerySection items={gallery} />
      </section>

      {/* 10. Testimonials Section */}
      <section className="bg-slate-100/70 dark:bg-slate-900/40 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <Badge variant="cyan">Student Success Stories</Badge>
            <h2 className="text-3xl font-extrabold mt-2">
              What Our Learners Say
            </h2>
          </div>
          <TestimonialsRow items={testimonials} />
        </div>
      </section>
    </div>
  );
}
