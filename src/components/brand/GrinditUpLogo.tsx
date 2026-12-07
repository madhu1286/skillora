import React from "react";
import { cn } from "@/lib/utils";

interface GrinditUpLogoProps {
  className?: string;
  showTagline?: boolean;
  inverted?: boolean;
  size?: "sm" | "md" | "lg";
  layout?: "horizontal" | "stacked";
}

export function GrinditUpLogo({
  className,
  showTagline = false,
  inverted = false,
  size = "md",
  layout = "horizontal",
}: GrinditUpLogoProps) {
  const iconSizes = {
    sm: "h-8 w-8",
    md: "h-10 w-10",
    lg: "h-14 w-14",
  };
  const textSizes = {
    sm: "text-xl",
    md: "text-2xl",
    lg: "text-3xl",
  };

  return (
    <div
      className={cn(
        "inline-flex select-none",
        layout === "stacked"
          ? "flex-col items-center gap-2 text-center"
          : "items-center gap-2.5",
        className
      )}
    >
      <img
        src="/brand/logo-icon.png"
        alt="grinditup"
        className={cn(iconSizes[size], "object-contain shrink-0")}
      />
      <div className="flex flex-col leading-none">
        <span
          style={{ fontFamily: "'Plus Jakarta Sans', 'Outfit', 'Poppins', sans-serif" }}
          className={cn(
            "font-extrabold tracking-tight lowercase",
            textSizes[size],
            inverted ? "text-white" : "text-slate-950 dark:text-white"
          )}
        >
          grinditup
        </span>
        {showTagline && (
          <span
            className={cn(
              "text-[10px] font-medium tracking-wide mt-1",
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
