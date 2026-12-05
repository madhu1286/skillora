import React from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export function PortalAccessDenied({
  currentRole,
  requiredRole,
}: {
  currentRole: string;
  requiredRole: string;
}) {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-slate-50 dark:bg-slate-950">
      <Card className="max-w-md w-full p-8 text-center space-y-4">
        <ShieldAlert className="h-12 w-12 text-rose-500 mx-auto" />
        <h1 className="text-2xl font-extrabold">403 — Access Restricted</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          You are signed in as <strong>{currentRole}</strong>. This portal requires{" "}
          <strong>{requiredRole}</strong> authorization.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link href={`/${currentRole}`}>
            <Button variant="primary">Go to My {currentRole} Portal</Button>
          </Link>
          <Link href="/">
            <Button variant="outline">Homepage</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
