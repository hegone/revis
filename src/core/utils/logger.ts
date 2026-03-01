type LogLevel = "debug" | "info" | "warn" | "error";

type LogContext = Record<string, unknown>;

type SerializedError = {
  name: string;
  message: string;
  stack?: string;
};

function truncate(value: string, maxLength: number): string {
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength)}…`;
}

function serializeError(error: unknown): SerializedError | undefined {
  if (!error) return undefined;

  if (error instanceof Error) {
    return {
      name: error.name,
      message: truncate(error.message, 300),
      stack: error.stack ? truncate(error.stack, 1000) : undefined,
    };
  }

  if (typeof error === "string") {
    return { name: "Error", message: truncate(error, 300) };
  }

  try {
    return { name: "Error", message: truncate(JSON.stringify(error), 300) };
  } catch {
    return { name: "Error", message: "Unserializable error" };
  }
}

function shouldTruncateAsSensitiveKey(key: string): boolean {
  const normalized = key.toLowerCase();
  return (
    normalized.includes("content") ||
    normalized.includes("manuscript") ||
    normalized.includes("episode") ||
    normalized.endsWith("_text") ||
    normalized.includes("prompt")
  );
}

function sanitizeContext(context: LogContext): LogContext {
  return Object.fromEntries(
    Object.entries(context).map(([key, value]) => {
      if (typeof value === "string") {
        return [key, truncate(value, shouldTruncateAsSensitiveKey(key) ? 50 : 200)];
      }
      return [key, value];
    }),
  );
}

function writeLog(
  level: LogLevel,
  event: string,
  context?: LogContext,
  error?: unknown,
) {
  const payload = {
    ts: new Date().toISOString(),
    level,
    event,
    ...(context ? { context: sanitizeContext(context) } : {}),
    ...(error ? { error: serializeError(error) } : {}),
  };

  const line = JSON.stringify(payload);

  if (level === "error") {
    console.error(line);
    return;
  }

  if (level === "warn") {
    console.warn(line);
    return;
  }

  if (level === "info") {
    // eslint-disable-next-line no-console -- logger infrastructure must use console.info
    console.info(line);
    return;
  }

  // eslint-disable-next-line no-console -- logger infrastructure must use console.debug
  console.debug(line);
}

/**
 * Provides a minimal structured logger for both server and client boundaries.
 *
 * Do not attach manuscript content or secrets to the context.
 */
export const logger = {
  debug(event: string, context?: LogContext) {
    writeLog("debug", event, context);
  },
  info(event: string, context?: LogContext) {
    writeLog("info", event, context);
  },
  warn(event: string, context?: LogContext, error?: unknown) {
    writeLog("warn", event, context, error);
  },
  error(event: string, context?: LogContext, error?: unknown) {
    writeLog("error", event, context, error);
  },
} as const;
