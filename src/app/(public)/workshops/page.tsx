import React from "react";
import Link from "next/link";
import { Calendar, Clock, Users } from "lucide-react";
import { getPublicHomeData } from "@/services/public-data";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatCurrency, formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function WorkshopsPublicPage() {
  const data = await getPublicHomeData();

  return (
    <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 space-y-10">
      <div className="max-w-2xl space-y-3">
        <Badge variant="cyan">Live Masterclasses</Badge>
        <h1 className="text-4xl font-extrabold tracking-tight">
          Upcoming Workshops & Technical Clinics
        </h1>
        <p className="text-slate-600 dark:text-slate-400">
          Join live practitioner-led workshops with downloadable materials, seat tracking,
          and participation certificates.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {data.workshops.map((w) => (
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
            <Link href="/student">
              <Button variant="primary" className="w-full">
                Register in Student Portal →
              </Button>
            </Link>
          </Card>
        ))}
      </div>
    </div>
  );
}
