import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireAuth } from "@/core/auth/auth-session";
import { createServerSupabaseClient } from "@/core/db/supabase/server";
import { getEpisodeInputSchema } from "@/core/types/episode";
import { logger } from "@/core/utils/logger";
import { consumeWriteApiRateLimit } from "@/core/utils/write-api-rate-limit";
import {
  createEpisodeVersionSnapshotForUser,
  listEpisodeVersionsForUser,
} from "@/features/works/services/episode-version-service";

const createVersionBodySchema = z.object({
  trigger: z.enum(["manual", "autosave", "analysis"]),
});

function createValidationErrorResponse(message: string) {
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

function createTypedErrorResponse(
  status: number,
  error: { code: string; message: string; details?: Record<string, unknown> },
) {
  return NextResponse.json({ error }, { status });
}

function mapServiceErrorToStatus(code: string): number {
  if (code === "VALIDATION_ERROR" || code === "INVALID_EPISODE_STATUS" || code === "INVALID_EPISODE_CONTENT") {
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

  if (code === "CONCURRENT_UPDATE" || code === "STATUS_TRANSITION_CONFLICT") {
    return 409;
  }

  return 500;
}

async function createContext() {
  const [supabaseClient, user] = await Promise.all([
    createServerSupabaseClient(),
    requireAuth(),
  ]);
  return { supabaseClient, user };
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ workId: string; episodeId: string }> },
) {
  const params = await context.params;
  const parsedParams = getEpisodeInputSchema.safeParse(params);
  if (!parsedParams.success) {
    return createValidationErrorResponse(parsedParams.error.issues[0]?.message ?? "요청 파라미터가 올바르지 않습니다.");
  }

  try {
    const serviceContext = await createContext();
    const result = await listEpisodeVersionsForUser(parsedParams.data, serviceContext);

    if (!result.success) {
      return createTypedErrorResponse(mapServiceErrorToStatus(result.error.code), result.error);
    }

    return NextResponse.json(
      {
        data: {
          versions: result.data.versions,
        },
      },
      { status: 200 },
    );
  } catch (error: unknown) {
    if (error instanceof AuthError) {
      return createTypedErrorResponse(error.status, { code: error.code, message: error.message });
    }

    logger.error(
      "episode_versions_route.get.unexpected_error",
      { workId: parsedParams.data.workId, episodeId: parsedParams.data.episodeId },
      error,
    );

    return createTypedErrorResponse(500, {
      code: "UNEXPECTED_ERROR",
      message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
    });
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ workId: string; episodeId: string }> },
) {
  const params = await context.params;
  const parsedParams = getEpisodeInputSchema.safeParse(params);
  if (!parsedParams.success) {
    return createValidationErrorResponse(parsedParams.error.issues[0]?.message ?? "요청 파라미터가 올바르지 않습니다.");
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return createValidationErrorResponse("요청 본문 형식이 올바르지 않습니다.");
  }

  const parsedBody = createVersionBodySchema.safeParse(rawBody);
  if (!parsedBody.success) {
    return createValidationErrorResponse(parsedBody.error.issues[0]?.message ?? "요청 본문이 올바르지 않습니다.");
  }

  try {
    const serviceContext = await createContext();
    const rateLimitResult = consumeWriteApiRateLimit({
      userId: serviceContext.user.id,
      routeKey: "episode-versions.post",
    });
    if (!rateLimitResult.allowed) {
      return createTypedErrorResponse(429, {
        code: "RATE_LIMITED",
        message: "요청이 너무 많습니다. 잠시 후 다시 시도해주세요.",
        details: { retryAfterSeconds: rateLimitResult.retryAfterSeconds },
      });
    }

    const result = await createEpisodeVersionSnapshotForUser(
      {
        workId: parsedParams.data.workId,
        episodeId: parsedParams.data.episodeId,
        trigger: parsedBody.data.trigger,
      },
      serviceContext,
    );

    if (!result.success) {
      return createTypedErrorResponse(mapServiceErrorToStatus(result.error.code), result.error);
    }

    return NextResponse.json(
      {
        data: {
          version: result.data.version,
        },
      },
      { status: 201 },
    );
  } catch (error: unknown) {
    if (error instanceof AuthError) {
      return createTypedErrorResponse(error.status, { code: error.code, message: error.message });
    }

    logger.error(
      "episode_versions_route.post.unexpected_error",
      { workId: parsedParams.data.workId, episodeId: parsedParams.data.episodeId },
      error,
    );

    return createTypedErrorResponse(500, {
      code: "UNEXPECTED_ERROR",
      message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
    });
  }
}
