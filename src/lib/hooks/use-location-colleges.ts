"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  filterLocalColleges,
  matchIndianState,
  type CollegeOption,
} from "@/lib/data/india-colleges";

export interface DetectedLocation {
  city: string;
  state: string;
  pincode: string;
}

export function useLocationColleges(params: {
  query: string;
  city: string;
  state: string;
  onDetectedLocation?: (loc: DetectedLocation) => void;
}) {
  const { query, city, state, onDetectedLocation } = params;
  const onDetectedRef = useRef(onDetectedLocation);
  onDetectedRef.current = onDetectedLocation;

  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [remoteColleges, setRemoteColleges] = useState<CollegeOption[]>([]);
  const [searchingColleges, setSearchingColleges] = useState(false);
  const [detectingLocation, setDetectingLocation] = useState(false);
  const [detectedLabel, setDetectedLabel] = useState("");
  const [locationError, setLocationError] = useState<string | null>(null);

  const localColleges = useMemo(
    () => filterLocalColleges({ query, city, state, limit: 15 }),
    [query, city, state]
  );

  // Debounced live college lookup whenever typed query, city, state, or GPS coords change
  useEffect(() => {
    const q = query.trim();
    const c = city.trim();
    const s = state.trim();
    if (!q && !c && !s && !coords) {
      setRemoteColleges([]);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearchingColleges(true);
      try {
        const sp = new URLSearchParams();
        if (q) sp.set("q", q);
        if (c) sp.set("city", c);
        if (s) sp.set("state", s);
        if (coords) {
          sp.set("lat", String(coords.lat));
          sp.set("lon", String(coords.lon));
        }
        const res = await fetch(`/api/colleges/search?${sp.toString()}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = (await res.json()) as { colleges?: CollegeOption[] };
        setRemoteColleges(json.colleges || []);
      } catch {
        // Ignore aborts and transient offline errors; local curated list still displays
      } finally {
        setSearchingColleges(false);
      }
    }, 240);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, city, state, coords]);

  // Merge instant curated results + live server results uniquely
  const colleges = useMemo(() => {
    const seen = new Set<string>();
    const merged: CollegeOption[] = [];
    for (const item of [...localColleges, ...remoteColleges]) {
      const key = item.name.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
      if (!key || seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
    }
    return merged.slice(0, 18);
  }, [localColleges, remoteColleges]);

  const requestLocationAccess = useCallback(
    (opts?: { silent?: boolean }): Promise<DetectedLocation | null> => {
      if (typeof window === "undefined" || !("geolocation" in navigator)) {
        if (!opts?.silent) {
          setLocationError("Browser geolocation is not supported on this device.");
        }
        return Promise.resolve(null);
      }

      setDetectingLocation(true);
      setLocationError(null);

      return new Promise((resolve) => {
        navigator.geolocation.getCurrentPosition(
          async (pos) => {
            const nextCoords = {
              lat: pos.coords.latitude,
              lon: pos.coords.longitude,
            };
            setCoords(nextCoords);
            try {
              const res = await fetch(
                `/api/location/lookup?lat=${encodeURIComponent(
                  nextCoords.lat
                )}&lon=${encodeURIComponent(nextCoords.lon)}`,
                { cache: "no-store" }
              );
              const json = (await res.json()) as {
                city?: string;
                state?: string;
                pincode?: string;
                error?: string;
              };
              const resolved: DetectedLocation = {
                city: json.city || "",
                state: matchIndianState(json.state || ""),
                pincode: json.pincode || "",
              };
              const label = [resolved.city, resolved.state].filter(Boolean).join(", ");
              if (label) setDetectedLabel(label);
              onDetectedRef.current?.(resolved);
              resolve(resolved);
            } catch {
              // Fall back silently to Vercel IP geo if reverse geocode failed
              try {
                const autoRes = await fetch("/api/location/lookup?auto=1", { cache: "no-store" });
                const autoJson = (await autoRes.json()) as {
                  city?: string;
                  state?: string;
                  pincode?: string;
                  lat?: string;
                  lon?: string;
                };
                if (autoJson.lat && autoJson.lon) {
                  setCoords({ lat: Number(autoJson.lat), lon: Number(autoJson.lon) });
                }
                if (autoJson.city || autoJson.state) {
                  const resolved: DetectedLocation = {
                    city: autoJson.city || "",
                    state: matchIndianState(autoJson.state || ""),
                    pincode: autoJson.pincode || "",
                  };
                  setDetectedLabel([resolved.city, resolved.state].filter(Boolean).join(", "));
                  onDetectedRef.current?.(resolved);
                  resolve(resolved);
                  return;
                }
              } catch {
                // Ignore fallback failure
              }
              resolve(null);
            } finally {
              setDetectingLocation(false);
            }
          },
          async (err) => {
            setDetectingLocation(false);
            if (err.code !== err.PERMISSION_DENIED) {
              // Desktop browsers without GPS hardware often emit POSITION_UNAVAILABLE: fall back silently to IP geo
              try {
                const autoRes = await fetch("/api/location/lookup?auto=1", { cache: "no-store" });
                const autoJson = (await autoRes.json()) as {
                  city?: string;
                  state?: string;
                  pincode?: string;
                  lat?: string;
                  lon?: string;
                };
                if (autoJson.lat && autoJson.lon) {
                  setCoords({ lat: Number(autoJson.lat), lon: Number(autoJson.lon) });
                }
                if (autoJson.city || autoJson.state) {
                  const resolved: DetectedLocation = {
                    city: autoJson.city || "",
                    state: matchIndianState(autoJson.state || ""),
                    pincode: autoJson.pincode || "",
                  };
                  setDetectedLabel([resolved.city, resolved.state].filter(Boolean).join(", "));
                  onDetectedRef.current?.(resolved);
                  resolve(resolved);
                  return;
                }
              } catch {
                // Ignore
              }
            } else if (!opts?.silent) {
              setLocationError(
                "Location permission blocked in Chrome — type City/Place, State, or Pincode to view colleges."
              );
            }
            resolve(null);
          },
          { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
        );
      });
    },
    []
  );

  const lookupPincode = useCallback(async (pin: string) => {
    const clean = pin.replace(/\D/g, "");
    if (clean.length !== 6) return null;
    try {
      const res = await fetch(
        `/api/location/lookup?pincode=${encodeURIComponent(clean)}`,
        { cache: "no-store" }
      );
      if (!res.ok) return null;
      const json = (await res.json()) as {
        city?: string;
        state?: string;
        pincode?: string;
      };
      const resolved: DetectedLocation = {
        city: json.city || "",
        state: matchIndianState(json.state || ""),
        pincode: clean,
      };
      const label = [resolved.city, resolved.state].filter(Boolean).join(", ");
      if (label) setDetectedLabel(label);
      onDetectedRef.current?.(resolved);
      return resolved;
    } catch {
      return null;
    }
  }, []);

  return {
    colleges,
    searchingColleges,
    detectingLocation,
    detectedLabel,
    locationError,
    coords,
    requestLocationAccess,
    lookupPincode,
  };
}
