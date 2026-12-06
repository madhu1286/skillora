"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Reusable Previous Page button that navigates back in browser history or falls back to a safe route.
 */
export function BackButton({
  fallbackHref = "/",
  className,
  label,
}: {
  fallbackHref?: string;
  className?: string;
  label?: string;
}) {
  const router = useRouter();

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
      return;
    }
    router.push(fallbackHref);
  };

  return (
    <button
      type="button"
      onClick={handleBack}
      title="Go to previous page"
      aria-label="Go to previous page"
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--card)]/90 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer shrink-0",
        className
      )}
    >
      <ArrowLeft className="h-4 w-4" />
      {label && <span>{label}</span>}
    </button>
  );
}
