import { NextRequest, NextResponse } from "next/server";
import { matchIndianState } from "@/lib/data/india-colleges";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const auto = req.nextUrl.searchParams.get("auto");
  const lat = req.nextUrl.searchParams.get("lat")?.trim();
  const lon = req.nextUrl.searchParams.get("lon")?.trim();
  const pincode = req.nextUrl.searchParams.get("pincode")?.trim();

  // 0. Automatic Vercel Edge/Server IP geolocation fallback (when browser GPS is unavailable)
  if (auto === "1") {
    const rawCity = req.headers.get("x-vercel-ip-city") || "";
    const rawRegion = req.headers.get("x-vercel-ip-country-region") || "";
    const rawLat = req.headers.get("x-vercel-ip-latitude") || "";
    const rawLon = req.headers.get("x-vercel-ip-longitude") || "";
    const decodedCity = rawCity ? decodeURIComponent(rawCity).trim() : "";
    const decodedRegion = rawRegion ? decodeURIComponent(rawRegion).trim() : "";
    const matchedState = matchIndianState(decodedRegion);
    if (decodedCity || matchedState) {
      return NextResponse.json({
        city: decodedCity,
        district: "",
        state: matchedState,
        pincode: "",
        lat: rawLat || undefined,
        lon: rawLon || undefined,
        source: "vercel_geo",
      });
    }
    return NextResponse.json({ city: "", state: "", pincode: "", source: "none" });
  }

  // 1. Pincode Lookup (India Post + Nominatim fallback)
  if (pincode && /^\d{6}$/.test(pincode)) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4500);
      const res = await fetch(
        `https://api.postalpincode.in/pincode/${encodeURIComponent(pincode)}`,
        {
          signal: controller.signal,
          headers: { "User-Agent": "GrinditUp-Platform/1.0" },
        }
      );
      clearTimeout(timeout);
      if (res.ok) {
        const json = (await res.json()) as Array<{
          Status?: string;
          PostOffice?: Array<{
            Name?: string;
            Block?: string;
            District?: string;
            Division?: string;
            State?: string;
          }>;
        }>;
        const office = json?.[0]?.PostOffice?.[0];
        if (json?.[0]?.Status === "Success" && office) {
          const city =
            (office.Block && office.Block !== "NA" ? office.Block : "") ||
            office.District ||
            office.Division ||
            office.Name ||
            "";
          const state = matchIndianState(office.State || "");
          return NextResponse.json({
            city,
            district: office.District || "",
            state,
            pincode,
            source: "india_post",
          });
        }
      }
    } catch {
      // Fall through to Nominatim
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4500);
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&countrycodes=in&postalcode=${encodeURIComponent(
          pincode
        )}&limit=1`,
        {
          signal: controller.signal,
          headers: { "User-Agent": "GrinditUp-Platform/1.0" },
        }
      );
      clearTimeout(timeout);
      if (res.ok) {
        const items = (await res.json()) as Array<{
          address?: Record<string, string>;
        }>;
        const addr = items?.[0]?.address;
        if (addr) {
          const city =
            addr.city ||
            addr.town ||
            addr.village ||
            addr.state_district ||
            addr.county ||
            "";
          return NextResponse.json({
            city,
            district: addr.state_district || "",
            state: matchIndianState(addr.state || ""),
            pincode,
            source: "nominatim_postal",
          });
        }
      }
    } catch {
      // Ignore network failure
    }

    return NextResponse.json(
      { error: "Could not resolve pincode", pincode },
      { status: 404 }
    );
  }

  // 2. GPS Reverse Geocode Lookup (lat/lon -> City, State, Pincode)
  if (!lat || !lon || Number.isNaN(Number(lat)) || Number.isNaN(Number(lon))) {
    return NextResponse.json(
      { error: "Provide valid lat & lon or a 6-digit pincode" },
      { status: 400 }
    );
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        lat
      )}&lon=${encodeURIComponent(lon)}&addressdetails=1`,
      {
        signal: controller.signal,
        headers: { "User-Agent": "GrinditUp-Platform/1.0" },
      }
    );
    clearTimeout(timeout);

    if (!res.ok) {
      return NextResponse.json(
        { error: "Location lookup unavailable" },
        { status: 502 }
      );
    }

    const data = (await res.json()) as {
      display_name?: string;
      address?: Record<string, string>;
    };
    const addr = data.address || {};
    const city =
      addr.city ||
      addr.town ||
      addr.suburb ||
      addr.village ||
      addr.municipality ||
      addr.state_district ||
      addr.county ||
      "";
    const state = matchIndianState(addr.state || "");
    const resolvedPin = (addr.postcode || "").replace(/\D/g, "").slice(0, 6);

    return NextResponse.json({
      city,
      district: addr.state_district || "",
      state,
      pincode: resolvedPin,
      displayName: data.display_name || "",
      source: "nominatim_reverse",
    });
  } catch {
    return NextResponse.json(
      { error: "Location service timed out" },
      { status: 504 }
    );
  }
}
