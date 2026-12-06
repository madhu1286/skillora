"use client";

import { useEffect, useState } from "react";
import type { SessionUser } from "@/types";

export interface ClientSessionState {
  user: SessionUser | null;
  enrolledCourseIds: string[];
  loaded: boolean;
}

let cachedState: ClientSessionState | null = null;
let inflightPromise: Promise<ClientSessionState> | null = null;

async function fetchClientSession(force = false): Promise<ClientSessionState> {
  if (!force && cachedState) return cachedState;
  if (!force && inflightPromise) return inflightPromise;

  inflightPromise = fetch("/api/auth/me", { cache: "no-store" })
    .then(async (res) => {
      if (!res.ok) {
        return { user: null, enrolledCourseIds: [], loaded: true };
      }
      const json = await res.json();
      return {
        user: (json?.user ?? null) as SessionUser | null,
        enrolledCourseIds: Array.isArray(json?.enrolledCourseIds)
          ? (json.enrolledCourseIds as string[])
          : [],
        loaded: true,
      };
    })
    .catch(() => ({ user: null, enrolledCourseIds: [], loaded: true }))
    .then((result) => {
      cachedState = result;
      inflightPromise = null;
      return result;
    });

  return inflightPromise;
}

/**
 * Shared client hook for checking whether the active user is logged in and enrolled in courses.
 */
export function useClientSession(): ClientSessionState {
  const [state, setState] = useState<ClientSessionState>(
    cachedState ?? { user: null, enrolledCourseIds: [], loaded: false }
  );

  useEffect(() => {
    let active = true;
    fetchClientSession(false).then((next) => {
      if (active) setState(next);
    });

    const onAuthChanged = () => {
      cachedState = null;
      inflightPromise = null;
      fetchClientSession(true).then((next) => {
        if (active) setState(next);
      });
    };

    window.addEventListener("grindit-up-auth-changed", onAuthChanged);
    return () => {
      active = false;
      window.removeEventListener("grindit-up-auth-changed", onAuthChanged);
    };
  }, []);

  return state;
}
