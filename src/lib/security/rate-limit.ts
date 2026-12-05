const buckets = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  limit = 60,
  windowMs = 60_000
): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const existing = buckets.get(key) ?? [];
  const valid = existing.filter((ts) => now - ts < windowMs);

  if (valid.length >= limit) {
    buckets.set(key, valid);
    return { allowed: false, remaining: 0 };
  }

  valid.push(now);
  buckets.set(key, valid);
  return { allowed: true, remaining: limit - valid.length };
}
