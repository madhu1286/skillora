"use client";

import React, { useId } from "react";
import { cn } from "@/lib/utils";
import {
  useTheme,
  type BrandLogoPresetId,
} from "@/components/ui/theme-provider";

interface GrinditUpLogoProps {
  className?: string;
  showTagline?: boolean;
  inverted?: boolean;
  size?: "sm" | "md" | "lg";
  layout?: "horizontal" | "stacked";
  forcePreset?: BrandLogoPresetId;
  previewCustomUrl?: string;
}

export function GrinditUpLogo({
  className,
  showTagline = false,
  inverted = false,
  size = "md",
  layout = "horizontal",
  forcePreset,
  previewCustomUrl,
}: GrinditUpLogoProps) {
  const { logoPreset, customLogoUrl } = useTheme();
  const uid = useId().replace(/:/g, "");

  const activePreset = forcePreset || logoPreset || "grinditup-circle-arrow";
  const resolvedCustomUrl = (previewCustomUrl ?? customLogoUrl ?? "").trim();

  const iconSizes = {
    sm: "h-9 w-9",
    md: "h-11 w-11",
    lg: "h-16 w-16",
  };
  const arrowHeights = {
    sm: "h-9 sm:h-10 w-auto",
    md: "h-12 w-auto",
    lg: "h-16 w-auto",
  };
  const stackedFullHeights = {
    sm: "h-11 w-auto",
    md: "h-16 w-auto",
    lg: "h-24 w-auto",
  };
  const customHeights = {
    sm: "h-9 max-w-[160px]",
    md: "h-11 max-w-[200px]",
    lg: "h-16 max-w-[260px]",
  };
  const darkGHeights = {
    sm: "h-9 w-auto",
    md: "h-12 w-auto",
    lg: "h-16 w-auto",
  };
  const inlineGHeights = {
    sm: "h-8 sm:h-9 w-auto",
    md: "h-11 w-auto",
    lg: "h-14 w-auto",
  };
  const textSizes = {
    sm: "text-xl",
    md: "text-2xl",
    lg: "text-3xl",
  };

  if (activePreset === "custom" && resolvedCustomUrl) {
    return (
      <div
        className={cn(
          "inline-flex select-none",
          layout === "stacked" ? "flex-col items-center gap-1.5 text-center" : "items-center gap-2.5",
          className
        )}
      >
        <img
          src={resolvedCustomUrl}
          alt="GRINDIT UP"
          className={cn(customHeights[size], "object-contain shrink-0 rounded-md")}
        />
        {showTagline && (
          <span
            className={cn(
              "text-[10px] font-medium tracking-wide",
              inverted ? "text-slate-300" : "text-slate-500 dark:text-slate-400"
            )}
          >
            Learn Skills. Build Careers.
          </span>
        )}
      </div>
    );
  }

  if (activePreset === "grinditup-inline-g") {
    return (
      <div
        className={cn(
          "inline-flex flex-col select-none",
          layout === "stacked" ? "items-center text-center" : "items-start",
          className
        )}
      >
        <div
          className={cn(
            "inline-flex items-center justify-center rounded-xl transition-colors",
            inverted
              ? "bg-white px-2.5 py-1 shadow-sm"
              : "dark:bg-white dark:px-2.5 dark:py-1"
          )}
        >
          <img
            src="/brand/logo-grindit-up-inline.png"
            alt="Grindit Up"
            className={cn(inlineGHeights[size], "object-contain shrink-0")}
          />
        </div>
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
    );
  }

  if (activePreset === "dark-g-chevron") {
    return (
      <div
        className={cn(
          "inline-flex flex-col select-none",
          layout === "stacked" ? "items-center text-center" : "items-start",
          className
        )}
      >
        <div
          className={cn(
            "inline-flex items-center justify-center rounded-xl transition-colors",
            inverted
              ? "bg-white px-2.5 py-1 shadow-sm"
              : "dark:bg-white dark:px-2.5 dark:py-1"
          )}
        >
          <img
            src="/brand/logo-dark-g.png"
            alt="grinditup"
            className={cn(darkGHeights[size], "object-contain shrink-0")}
          />
        </div>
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
    );
  }

  if (activePreset === "coral-g-chevron") {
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

  if (activePreset === "grinditup-arrow") {
    const gradId = `grinditArrow_${uid}`;
    return (
      <div
        className={cn(
          "inline-flex flex-col select-none",
          layout === "stacked" ? "items-center text-center" : "items-start",
          className
        )}
      >
        <svg
          viewBox="0 0 470 154"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={cn(arrowHeights[size], "shrink-0")}
          role="img"
          aria-label="GRINDIT UP"
        >
          <defs>
            <linearGradient id={gradId} x1="224" y1="142" x2="442" y2="12" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#EC6426" />
              <stop offset="55%" stopColor="#F68E1C" />
              <stop offset="100%" stopColor="#FCB913" />
            </linearGradient>
          </defs>
          <path
            d="M 224 142 C 318 136, 376 104, 410 56 L 444 70 L 438 11 L 357 36 L 385 48 C 356 96, 304 126, 224 142 Z"
            fill={`url(#${gradId})`}
          />
          <text
            x="14"
            y="122"
            fontFamily="'Plus Jakarta Sans', 'Outfit', 'Segoe UI', system-ui, sans-serif"
            fontWeight="800"
            fontSize="64"
            letterSpacing="-1.5"
            className={inverted ? "fill-black/50" : "fill-slate-900/20 dark:fill-black/60"}
          >
            GRINDIT
          </text>
          <text
            x="12"
            y="120"
            fontFamily="'Plus Jakarta Sans', 'Outfit', 'Segoe UI', system-ui, sans-serif"
            fontWeight="800"
            fontSize="64"
            letterSpacing="-1.5"
            className={inverted ? "fill-white" : "fill-slate-950 dark:fill-white"}
          >
            GRINDIT
          </text>
          <text
            x="284"
            y="122"
            fontFamily="'Plus Jakarta Sans', 'Outfit', 'Segoe UI', system-ui, sans-serif"
            fontWeight="800"
            fontSize="64"
            letterSpacing="-1.5"
            fill="#7c2d12"
            fillOpacity="0.48"
          >
            UP
          </text>
          <text
            x="282"
            y="120"
            fontFamily="'Plus Jakarta Sans', 'Outfit', 'Segoe UI', system-ui, sans-serif"
            fontWeight="800"
            fontSize="64"
            letterSpacing="-1.5"
            fill="#EF6826"
          >
            UP
          </text>
        </svg>

        {showTagline && (
          <span
            className={cn(
              "text-[10px] font-medium tracking-wide mt-0.5 pl-1",
              inverted ? "text-slate-300" : "text-slate-500 dark:text-slate-400"
            )}
          >
            Learn Skills. Build Careers.
          </span>
        )}
      </div>
    );
  }

  // Default: Uploaded Spiral G + Upward Coral Arrow ("GRiNDiT UP")
  if (layout === "stacked") {
    return (
      <div className={cn("inline-flex flex-col items-center gap-1.5 select-none text-center", className)}>
        <div
          className={cn(
            "inline-flex items-center justify-center rounded-2xl transition-colors",
            inverted
              ? "bg-white px-4 py-2.5 shadow-md"
              : "dark:bg-white dark:px-4 dark:py-2.5"
          )}
        >
          <img
            src="/brand/logo-circle-arrow-full.png"
            alt="GRiNDiT UP"
            className={cn(stackedFullHeights[size], "object-contain shrink-0")}
          />
        </div>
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
    );
  }

  return (
    <div className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <div
        className={cn(
          "inline-flex items-center justify-center rounded-full shrink-0",
          inverted ? "bg-white p-1 shadow-sm" : "dark:bg-white dark:p-1"
        )}
      >
        <img
          src="/brand/logo-circle-arrow-emblem.png"
          alt="GRiNDiT UP"
          className={cn(iconSizes[size], "object-contain shrink-0")}
        />
      </div>
      <div className="flex flex-col leading-none">
        <span
          style={{ fontFamily: "'Plus Jakarta Sans', 'Outfit', 'Poppins', sans-serif" }}
          className={cn(
            "font-extrabold tracking-tight leading-none",
            textSizes[size],
            inverted ? "text-white" : "text-slate-950 dark:text-white"
          )}
        >
          GR<span className="text-[#EB6133]">i</span>ND
          <span className="text-[#EB6133]">i</span>T{" "}
          <span>UP</span>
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
