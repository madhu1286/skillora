import React from "react";
import { ensureCollegeWorkshopColumns, query } from "@/lib/db";
import { Badge } from "@/components/ui/card";
import {
  CollegeWorkshopClient,
  type PublishedCollegeWorkshop,
} from "@/components/public/CollegeWorkshopClient";

export const dynamic = "force-dynamic";

export default async function CollegeWorkshopPage() {
  await ensureCollegeWorkshopColumns();
  const res = await query<PublishedCollegeWorkshop>(
    `SELECT id, title, slug, workshop_date::text, days_count, days_label,
            schedule_details, members_going, venue_college, status
     FROM college_workshops
     WHERE is_published = TRUE AND status IN ('upcoming', 'live')
     ORDER BY workshop_date ASC, created_at DESC`
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 space-y-10">
      <div className="max-w-3xl space-y-3">
        <Badge variant="cyan">Campus &amp; College Programs</Badge>
        <h1 className="text-4xl font-extrabold tracking-tight">
          College Workshop Registration
        </h1>
        <p className="text-slate-600 dark:text-slate-400">
          Verify your Gmail address via OTP so your official workshop certificate can be
          emailed after completion, complete your college &amp; branch details, and join
          the official workshop WhatsApp group.
        </p>
      </div>

      <CollegeWorkshopClient workshops={res.rows} />
    </div>
  );
}
