import React from "react";
import { getPublicHomeData } from "@/services/public-data";
import { CourseCatalogClient } from "@/components/courses/CourseCatalogClient";
import { Badge } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function CoursesPage() {
  const data = await getPublicHomeData();

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-10">
      <div className="max-w-2xl space-y-3">
        <Badge variant="cyan">Skillora Course Catalog</Badge>
        <h1 className="text-4xl font-extrabold tracking-tight">
          Industry-Ready Courses & Career Tracks
        </h1>
        <p className="text-slate-600 dark:text-slate-400">
          Every course is Admin-approved, structured with guided video & PDF modules,
          3-question practice checks, 75% mandatory module exams, and QR-verified certificates.
        </p>
      </div>
      <CourseCatalogClient courses={data.courses} />
    </div>
  );
}
