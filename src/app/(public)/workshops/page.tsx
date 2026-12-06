import React from "react";
import { getPublicHomeData } from "@/services/public-data";
import { WorkshopsCatalogClient } from "@/components/public/WorkshopsCatalogClient";
import { Badge } from "@/components/ui/card";

export const revalidate = 60;

export default async function WorkshopsPublicPage() {
  const data = await getPublicHomeData();

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-10">
      <div className="max-w-2xl space-y-3">
        <Badge variant="cyan">Live Masterclasses</Badge>
        <h1 className="text-4xl font-extrabold tracking-tight">
          Upcoming Workshops &amp; Technical Clinics
        </h1>
        <p className="text-slate-600 dark:text-slate-400">
          Register directly with your exact name and email (no account required) to receive
          your verified participation or appreciation certificate via email.
        </p>
      </div>

      <WorkshopsCatalogClient workshops={data.workshops} />
    </div>
  );
}
