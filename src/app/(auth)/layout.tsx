import React from "react";
import { BackButton } from "@/components/ui/back-button";

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="relative min-h-screen">
      <BackButton
        fallbackHref="/"
        className="fixed top-4 left-4 z-50 border-white/25 bg-slate-900/40 text-white hover:bg-slate-900/65 dark:bg-slate-900/60 dark:hover:bg-slate-900/80 backdrop-blur-md"
      />
      {children}
    </div>
  );
}
