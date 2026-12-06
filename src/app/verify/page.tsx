"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, ShieldCheck } from "lucide-react";
import { PublicNavbar } from "@/components/navbar/PublicNavbar";
import { Footer } from "@/components/layouts/Footer";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function VerifyLookupPage() {
  const router = useRouter();
  const [code, setCode] = useState("SKL-2026-00001");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    router.push(`/verify/${encodeURIComponent(code.trim().toUpperCase())}`);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <PublicNavbar />
      <main className="flex-1 mx-auto max-w-2xl w-full px-4 py-16 flex flex-col justify-center">
        <Card className="p-8 space-y-6 text-center">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
            <ShieldCheck className="h-8 w-8" />
          </div>
          <div>
            <Badge variant="cyan">Server-Side Registry Check</Badge>
            <h1 className="text-3xl font-extrabold mt-2">
              Verify Grindit Up Certificate
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
              Enter a Grindit Up Certificate ID (for example{" "}
              <code className="font-mono font-bold">SKL-2026-00001</code>) or scan the
              QR code on any PDF certificate.
            </p>
          </div>
          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
            <Input
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="e.g. SKL-2026-00001"
              className="font-mono uppercase"
            />
            <Button type="submit" variant="primary" className="shrink-0">
              <Search className="h-4 w-4" />
              Verify Now
            </Button>
          </form>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
