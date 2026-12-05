import React from "react";
import Link from "next/link";
import { getPublicHomeData } from "@/services/public-data";
import { InternshipShowcase } from "@/components/public/HomeInteractiveSections";
import { Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function InternshipsPublicPage() {
  const data = await getPublicHomeData();

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="max-w-2xl space-y-3">
          <Badge variant="purple">Skillora Career Internships</Badge>
          <h1 className="text-4xl font-extrabold tracking-tight">
            Real-World Internships & Guided Sprints
          </h1>
          <p className="text-slate-600 dark:text-slate-400">
            Choose from Short-Term, Long-Term, Online, and Project-Based internships.
            Apply directly from your Student Portal and earn verified experience credentials.
          </p>
        </div>
        <Link href="/student">
          <Button variant="primary">Apply via Student Portal →</Button>
        </Link>
      </div>

      <InternshipShowcase internships={data.internships} />
    </div>
  );
}
