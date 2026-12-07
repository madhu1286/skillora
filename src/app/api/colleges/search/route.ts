import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import {
  filterLocalColleges,
  matchIndianState,
  type CollegeOption,
} from "@/lib/data/india-colleges";

export const dynamic = "force-dynamic";

interface SearchCollegeResult extends CollegeOption {
  source: "curated" | "partner" | "osm";
}

function dedupeColleges(items: SearchCollegeResult[]): SearchCollegeResult[] {
  const seen = new Set<string>();
  const out: SearchCollegeResult[] = [];
  for (const item of items) {
    const cleanName = item.name.trim();
    if (!cleanName) continue;
    const key = cleanName.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({
      name: cleanName,
      city: item.city.trim(),
      state: matchIndianState(item.state),
      source: item.source,
    });
  }
  return out;
}

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() || "";
  const city = req.nextUrl.searchParams.get("city")?.trim() || "";
  const rawState = req.nextUrl.searchParams.get("state")?.trim() || "";
  const state = matchIndianState(rawState);
  const lat = req.nextUrl.searchParams.get("lat")?.trim() || "";
  const lon = req.nextUrl.searchParams.get("lon")?.trim() || "";

  const results: SearchCollegeResult[] = [];

  // 1. Partner colleges registered in PostgreSQL
  try {
    const dbRes = await query<{
      college_name: string;
      city: string | null;
      state: string | null;
    }>(
      `SELECT college_name, city, state
       FROM college_partnerships
       WHERE ($1 = '' OR LOWER(college_name) LIKE '%' || LOWER($1) || '%' OR LOWER(COALESCE(city, '')) LIKE '%' || LOWER($1) || '%')
       LIMIT 15`,
      [q || city]
    );
    for (const row of dbRes.rows) {
      results.push({
        name: row.college_name,
        city: row.city || city || "",
        state: row.state || state || "",
        source: "partner",
      });
    }
  } catch {
    // Ignore DB errors cleanly
  }

  // 2. Curated Indian college list
  for (const c of filterLocalColleges({ query: q, city, state, limit: 15 })) {
    results.push({ ...c, source: "curated" });
  }

  // 3. Live OpenStreetMap / Overpass lookup for typed query OR nearby GPS / city
  const hasCoords =
    Boolean(lat) &&
    Boolean(lon) &&
    !Number.isNaN(Number(lat)) &&
    !Number.isNaN(Number(lon));

  if (q.length >= 2) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const searchParts = [q];
      if (!/college|institute|university|iit|nit|iiit|school/i.test(q)) {
        searchParts.push("college");
      }
      if (city) searchParts.push(city);
      if (state) searchParts.push(state);
      const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=in&limit=12&q=${encodeURIComponent(
        searchParts.join(" ")
      )}`;
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { "User-Agent": "GrinditUp-Platform/1.0" },
      });
      clearTimeout(timeout);
      if (res.ok) {
        const items = (await res.json()) as Array<{
          name?: string;
          display_name?: string;
          class?: string;
          type?: string;
          address?: Record<string, string>;
        }>;
        for (const item of items) {
          const addr = item.address || {};
          const rawName =
            item.name ||
            addr.amenity ||
            addr.university ||
            addr.college ||
            item.display_name?.split(",")[0] ||
            "";
          const isEducationOrNamedMatch =
            item.class === "amenity" ||
            item.type === "college" ||
            item.type === "university" ||
            /college|institute|university|technology|polytechnic|engineering|academy/i.test(
              rawName
            );
          if (!rawName || !isEducationOrNamedMatch) continue;
          results.push({
            name: rawName,
            city:
              addr.city ||
              addr.town ||
              addr.suburb ||
              addr.state_district ||
              city ||
              "",
            state: matchIndianState(addr.state || state || ""),
            source: "osm",
          });
        }
      }
    } catch {
      // Keep local results if live API times out or is offline
    }
  } else if (hasCoords) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);
      const overpassQuery = `[out:json][timeout:4];(nwr["amenity"~"^(college|university)$"]["name"](around:25000,${Number(
        lat
      )},${Number(lon)}););out center 18;`;
      const res = await fetch("https://overpass-api.de/api/interpreter", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "User-Agent": "GrinditUp-Platform/1.0",
        },
        body: `data=${encodeURIComponent(overpassQuery)}`,
      });
      clearTimeout(timeout);
      if (res.ok) {
        const data = (await res.json()) as {
          elements?: Array<{ tags?: Record<string, string> }>;
        };
        for (const el of data.elements || []) {
          const tags = el.tags || {};
          if (!tags.name) continue;
          results.push({
            name: tags.name,
            city: tags["addr:city"] || city || "",
            state: matchIndianState(tags["addr:state"] || state || ""),
            source: "osm",
          });
        }
      }
    } catch {
      // Fallback safely to curated/city search below
    }
  } else if (city.length >= 2) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=in&limit=12&q=${encodeURIComponent(
        `college in ${city} ${state}`.trim()
      )}`;
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { "User-Agent": "GrinditUp-Platform/1.0" },
      });
      clearTimeout(timeout);
      if (res.ok) {
        const items = (await res.json()) as Array<{
          name?: string;
          display_name?: string;
          class?: string;
          type?: string;
          address?: Record<string, string>;
        }>;
        for (const item of items) {
          const addr = item.address || {};
          const rawName =
            item.name ||
            addr.amenity ||
            addr.university ||
            addr.college ||
            item.display_name?.split(",")[0] ||
            "";
          if (
            !rawName ||
            !/college|institute|university|technology|polytechnic|engineering/i.test(
              rawName
            )
          ) {
            continue;
          }
          results.push({
            name: rawName,
            city:
              addr.city ||
              addr.town ||
              addr.suburb ||
              addr.state_district ||
              city,
            state: matchIndianState(addr.state || state || ""),
            source: "osm",
          });
        }
      }
    } catch {
      // Keep local results
    }
  }

  return NextResponse.json(
    { colleges: dedupeColleges(results).slice(0, 20) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
