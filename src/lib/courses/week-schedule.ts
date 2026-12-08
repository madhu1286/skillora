const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type WeekWindowStatus = "upcoming" | "open" | "expired";

export interface ModuleWeekWindow {
  weekNumber: number;
  opensAt: string;
  closesAt: string;
  status: WeekWindowStatus;
  isLocked: boolean;
  daysUntilOpen: number;
  daysRemaining: number;
}

export function resolveModuleWeekNumber(
  weekNumber: number | null | undefined,
  moduleOrder: number
): number {
  if (weekNumber && weekNumber > 0) return weekNumber;
  return Math.floor(Math.max(0, moduleOrder - 1) / 2) + 1;
}

/**
 * Computes the open/lock window for a week relative to student enrollment:
 * - Week 1 opens immediately upon enrollment (`enrolledAt`).
 * - Week `N` opens `(N - 1) * 7` days after `enrolledAt`.
 * - After opening, each week remains unlocked for 14 days (`opensAt + 14 days`),
 *   after which the week and its module assignments are locked.
 */
export function getModuleWeekWindowStatus(params: {
  enrolledAt: string | Date | null | undefined;
  weekNumber: number;
  now?: Date;
}): ModuleWeekWindow {
  const nowDate = params.now ?? new Date();
  const parsedBase = params.enrolledAt ? new Date(params.enrolledAt) : nowDate;
  const baseMs = Number.isNaN(parsedBase.getTime()) ? nowDate.getTime() : parsedBase.getTime();
  const safeWeek = Math.max(1, Math.floor(params.weekNumber));

  const opensMs = baseMs + (safeWeek - 1) * 7 * MS_PER_DAY;
  const closesMs = opensMs + 14 * MS_PER_DAY;
  const nowMs = nowDate.getTime();

  let status: WeekWindowStatus = "open";
  if (nowMs < opensMs) {
    status = "upcoming";
  } else if (nowMs > closesMs) {
    status = "expired";
  }

  return {
    weekNumber: safeWeek,
    opensAt: new Date(opensMs).toISOString(),
    closesAt: new Date(closesMs).toISOString(),
    status,
    isLocked: status !== "open",
    daysUntilOpen: nowMs < opensMs ? Math.max(1, Math.ceil((opensMs - nowMs) / MS_PER_DAY)) : 0,
    daysRemaining: status === "open" ? Math.max(0, Math.ceil((closesMs - nowMs) / MS_PER_DAY)) : 0,
  };
}
