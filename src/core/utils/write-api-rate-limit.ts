const WRITE_API_RATE_LIMIT_WINDOW_MS = 60_000;
const WRITE_API_RATE_LIMIT_MAX_REQUESTS = 60;

type WriteApiRateLimitAllowed = {
  allowed: true;
};

type WriteApiRateLimitDenied = {
  allowed: false;
  retryAfterSeconds: number;
};

type WriteApiRateLimitResult =
  | WriteApiRateLimitAllowed
  | WriteApiRateLimitDenied;

type ConsumeWriteApiRateLimitInput = {
  userId: string;
  routeKey: string;
};

// In-memory bucket store (effective per serverless instance, not globally shared).
const requestTimestampsByKey = new Map<string, number[]>();
let cleanupCounter = 0;

/**
 * Applies a per-user sliding-window limit for write-heavy API endpoints.
 *
 * This limiter is process-local and best-effort on serverless infrastructure.
 */
export function consumeWriteApiRateLimit({
  userId,
  routeKey,
}: ConsumeWriteApiRateLimitInput): WriteApiRateLimitResult {
  const key = `${userId}:${routeKey}`;
  const now = Date.now();
  const windowStart = now - WRITE_API_RATE_LIMIT_WINDOW_MS;
  const recentTimestamps = (requestTimestampsByKey.get(key) ?? []).filter(
    (timestamp) => timestamp > windowStart,
  );

  cleanupCounter += 1;
  if (cleanupCounter % 128 === 0) {
    for (const [entryKey, timestamps] of requestTimestampsByKey.entries()) {
      const freshTimestamps = timestamps.filter(
        (timestamp) => timestamp > windowStart,
      );
      if (freshTimestamps.length === 0) {
        requestTimestampsByKey.delete(entryKey);
      } else {
        requestTimestampsByKey.set(entryKey, freshTimestamps);
      }
    }
  }

  if (recentTimestamps.length >= WRITE_API_RATE_LIMIT_MAX_REQUESTS) {
    requestTimestampsByKey.set(key, recentTimestamps);

    const oldestTimestamp = recentTimestamps[0];
    const retryAfterMs = Math.max(
      oldestTimestamp + WRITE_API_RATE_LIMIT_WINDOW_MS - now,
      1_000,
    );

    return {
      allowed: false,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1_000),
    };
  }

  recentTimestamps.push(now);
  requestTimestampsByKey.set(key, recentTimestamps);

  return { allowed: true };
}
