import React from "react";
import Link from "next/link";
import { Award, Star } from "lucide-react";
import { getPublicHomeData } from "@/services/public-data";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function MentorsPublicPage() {
  const data = await getPublicHomeData();

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-10">
      <div className="max-w-2xl space-y-3">
        <Badge variant="purple">Faculty & Industry Mentors</Badge>
        <h1 className="text-4xl font-extrabold tracking-tight">
          Learn With Vetted Engineering Mentors
        </h1>
        <p className="text-slate-600 dark:text-slate-400">
          Select your preferred mentor during course registration, book 1:1 slots,
          and receive detailed assignment reviews.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {data.mentors.map((m) => (
          <Card key={m.id} className="p-6 flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <img
                  src={
                    m.photo_url ||
                    `https://api.dicebear.com/9.x/initials/svg?seed=${encodeURIComponent(m.display_name)}`
                  }
                  alt={m.display_name}
                  className="h-16 w-16 rounded-2xl object-cover"
                />
                <div>
                  <h2 className="text-lg font-bold">{m.display_name}</h2>
                  <p className="text-xs font-semibold text-violet-700 dark:text-cyan-400">
                    {m.qualification}
                  </p>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
                    <span className="inline-flex items-center gap-1">
                      <Award className="h-3.5 w-3.5 text-cyan-500" />
                      {m.experience_years}+ yrs
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Star className="h-3.5 w-3.5 text-amber-400 fill-current" />
                      {m.rating}
                    </span>
                  </div>
                </div>
              </div>
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {m.specialization}
              </p>
              {m.bio && (
                <p className="text-xs text-slate-500 leading-relaxed">{m.bio}</p>
              )}
              <div>
                <p className="text-[11px] uppercase font-semibold text-slate-400 mb-1.5">
                  Courses Handled
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(m.courses_handled || []).map((c) => (
                    <Badge key={c}>{c}</Badge>
                  ))}
                </div>
              </div>
            </div>
            <Link href="/courses">
              <Button variant="outline" size="sm" className="w-full">
                Choose Mentor on Enrollment
              </Button>
            </Link>
          </Card>
        ))}
      </div>
    </div>
  );
}
