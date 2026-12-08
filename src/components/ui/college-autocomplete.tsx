"use client";

import React, { useEffect, useRef, useState } from "react";
import { Building2, Loader2, MapPin } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useLocationColleges } from "@/lib/hooks/use-location-colleges";

export function CollegeAutocompleteInput({
  value,
  onChange,
  placeholder = "Type college name to search...",
  required,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [loc, setLoc] = useState({ city: "", state: "" });
  const containerRef = useRef<HTMLDivElement | null>(null);
  const promptedLocRef = useRef(false);

  const { colleges, searchingColleges, requestLocationAccess } = useLocationColleges({
    query: value,
    city: loc.city,
    state: loc.state,
    onDetectedLocation: (detected) => {
      setLoc({
        city: detected.city || "",
        state: detected.state || "",
      });
    },
  });

  useEffect(() => {
    if (promptedLocRef.current) return;
    promptedLocRef.current = true;
    void requestLocationAccess({ silent: true });
  }, [requestLocationAccess]);

  return (
    <div
      ref={containerRef}
      className="relative"
      onBlur={(e) => {
        if (
          containerRef.current &&
          !containerRef.current.contains(e.relatedTarget as Node | null)
        ) {
          setOpen(false);
        }
      }}
    >
      <div className="relative">
        <Input
          required={required}
          autoComplete="off"
          placeholder={placeholder}
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          className={className}
        />
        {searchingColleges && (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        )}
      </div>

      {open && (colleges.length > 0 || value.trim().length > 0) && (
        <div className="absolute left-0 right-0 top-full z-40 mt-1 max-h-60 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl">
          {colleges.map((c) => (
            <button
              key={`${c.name}-${c.city}`}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                onChange(c.name);
                setOpen(false);
              }}
              className="w-full text-left px-3 py-2 text-xs hover:bg-violet-50 dark:hover:bg-slate-800 border-b border-slate-100 dark:border-slate-800 last:border-b-0 cursor-pointer"
            >
              <p className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-violet-600 dark:text-cyan-400 shrink-0" />
                <span className="truncate">{c.name}</span>
              </p>
              {(c.city || c.state) && (
                <p className="text-[11px] text-slate-500 pl-5 flex items-center gap-1">
                  <MapPin className="h-3 w-3 shrink-0" />
                  {[c.city, c.state].filter(Boolean).join(", ")}
                </p>
              )}
            </button>
          ))}
          {value.trim() && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setOpen(false)}
              className="w-full text-left px-3 py-2 text-[11px] font-semibold text-violet-700 dark:text-cyan-400 bg-slate-50 dark:bg-slate-950/60 hover:bg-violet-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Use &ldquo;{value.trim()}&rdquo;
            </button>
          )}
        </div>
      )}
    </div>
  );
}
