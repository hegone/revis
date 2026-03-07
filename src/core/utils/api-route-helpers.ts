import { NextResponse } from "next/server";

export function createValidationErrorResponse(message: string) {
  return NextResponse.json(
    {
      error: {
        code: "VALIDATION_ERROR",
        message,
      },
    },
    { status: 400 },
  );
}

export function createTypedErrorResponse(
  status: number,
  error: { code: string; message: string; details?: Record<string, unknown> },
) {
  return NextResponse.json({ error }, { status });
}

export function mapServiceErrorToStatus(code: string): number {
  if (
    code === "VALIDATION_ERROR" ||
    code === "INVALID_EPISODE_STATUS" ||
    code === "INVALID_EPISODE_CONTENT" ||
    code === "UNSUPPORTED_ANALYSIS_JOB_TYPE"
  ) {
    return 400;
  }

  if (code === "UNAUTHORIZED") {
    return 401;
  }

  if (code === "FORBIDDEN") {
    return 403;
  }

  if (code === "NOT_FOUND" || code === "VERSION_NOT_FOUND") {
    return 404;
  }

  if (
    code === "ALREADY_RESOLVED" ||
    code === "CONCURRENT_UPDATE" ||
    code === "STATUS_TRANSITION_CONFLICT"
  ) {
    return 409;
  }

  if (code === "ACTIVE_JOB_LIMIT_EXCEEDED") {
    return 429;
  }

  return 500;
}
