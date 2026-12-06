import React from "react";
import { cn } from "@/lib/utils";

interface GrinditUpLogoProps {
  className?: string;
  showTagline?: boolean;
  inverted?: boolean;
  size?: "sm" | "md" | "lg";
}

export function GrinditUpLogo({
  className,
  showTagline = false,
  inverted = false,
  size = "md",
}: GrinditUpLogoProps) {
  const iconSizes = {
    sm: "h-8 w-8",
    md: "h-10 w-10",
    lg: "h-12 w-12",
  };
  const textSizes = {
    sm: "text-lg",
    md: "text-xl",
    lg: "text-2xl",
  };

  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn(iconSizes[size], "shrink-0 drop-shadow-sm")}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="grinditUpGrad" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#1e1b4b" />
            <stop offset="55%" stopColor="#6d28d9" />
            <stop offset="100%" stopColor="#06b6d4" />
          </linearGradient>
        </defs>
        <rect width="48" height="48" rx="12" fill="url(#grinditUpGrad)" />
        <path
          d="M24 10L38 17L24 24L10 17L24 10Z"
          fill="#ffffff"
          fillOpacity="0.95"
        />
        <path
          d="M15 22.5V30.5C15 33.2 19 36 24 36C29 36 33 33.2 33 30.5V22.5L24 27L15 22.5Z"
          fill="#22d3ee"
          fillOpacity="0.92"
        />
        <circle cx="38" cy="28" r="2.2" fill="#ffffff" />
        <path d="M38 17V26" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <div className="flex flex-col leading-none">
        <span
          className={cn(
            "font-extrabold tracking-tight",
            textSizes[size],
            inverted ? "text-white" : "text-slate-900 dark:text-white"
          )}
        >
          GRINDIT <span className="text-cyan-500">UP</span>
        </span>
        {showTagline && (
          <span
            className={cn(
              "text-[10px] font-medium tracking-wide mt-0.5",
              inverted ? "text-slate-300" : "text-slate-500 dark:text-slate-400"
            )}
          >
            Learn Skills. Build Careers.
          </span>
        )}
      </div>
    </div>
  );
}
