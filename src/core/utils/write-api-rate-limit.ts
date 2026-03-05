const WRITE_API_RATE_LIMIT_WINDOW_MS = 60_000;
const WRITE_API_RATE_LIMIT_MAX_REQUESTS = 60;

type WriteApiSoftThrottleAllowed = {
  allowed: true;
};

type WriteApiSoftThrottleDenied = {
  allowed: false;
  retryAfterSeconds: number;
};

type WriteApiSoftThrottleResult =
  | WriteApiSoftThrottleAllowed
  | WriteApiSoftThrottleDenied;

type ConsumeWriteApiSoftThrottleInput = {
  userId: string;
  routeKey: string;
};

// In-memory bucket store (effective per process, not globally shared).
const requestTimestampsByKey = new Map<string, number[]>();
let cleanupCounter = 0;

/**
 * Applies a per-user process-local soft throttle for write-heavy API endpoints.
 *
 * This control is best-effort and should not be treated as a strict
 * cross-instance abuse defense on horizontally scaled/serverless deployments.
 */
export function consumeWriteApiSoftThrottle({
  userId,
  routeKey,
}: ConsumeWriteApiSoftThrottleInput): WriteApiSoftThrottleResult {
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

/**
 * @deprecated Use `consumeWriteApiSoftThrottle`.
 */
export const consumeWriteApiRateLimit = consumeWriteApiSoftThrottle;
