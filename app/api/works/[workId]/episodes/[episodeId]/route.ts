import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireAuth } from "@/core/auth/auth-session";
import { createServerSupabaseClient } from "@/core/db/supabase/server";
import { getEpisodeInputSchema } from "@/core/types/episode";
import { logger } from "@/core/utils/logger";
import { autosaveEpisodeForUser } from "@/features/works/services/episode-editor-service";
import { getEpisodeForWorkForUser } from "@/features/works/services/works-service";

const autosaveBodySchema = z.object({
  content_json: z.unknown(),
  content_text: z.string(),
  writing_time_delta_seconds: z.number().int().nonnegative(),
  client_version: z.number().int().positive().optional(),
}).refine((value) => value.client_version !== undefined, {
  path: ["client_version"],
  message: "클라이언트 버전(client_version)이 필요합니다.",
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
    const result = await getEpisodeForWorkForUser(parsedParams.data, serviceContext);

    if (!result.success) {
      return createTypedErrorResponse(mapServiceErrorToStatus(result.error.code), result.error);
    }

    return NextResponse.json(
      {
        data: {
          episode: result.data.episode,
        },
      },
      { status: 200 },
    );
  } catch (error: unknown) {
    if (error instanceof AuthError) {
      return createTypedErrorResponse(error.status, { code: error.code, message: error.message });
    }

    logger.error(
      "episodes_route.get.unexpected_error",
      { workId: parsedParams.data.workId, episodeId: parsedParams.data.episodeId },
      error,
    );

    return createTypedErrorResponse(500, {
      code: "UNEXPECTED_ERROR",
      message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
    });
  }
}

export async function PATCH(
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

  const parsedBody = autosaveBodySchema.safeParse(rawBody);
  if (!parsedBody.success) {
    return createValidationErrorResponse(parsedBody.error.issues[0]?.message ?? "요청 본문이 올바르지 않습니다.");
  }

  const clientVersion = parsedBody.data.client_version;
  if (clientVersion === undefined) {
    return createValidationErrorResponse("클라이언트 버전(client_version)이 필요합니다.");
  }

  try {
    const serviceContext = await createContext();
    const result = await autosaveEpisodeForUser(
      {
        workId: parsedParams.data.workId,
        episodeId: parsedParams.data.episodeId,
        contentJson: parsedBody.data.content_json,
        contentText: parsedBody.data.content_text,
        writingTimeDeltaSeconds: parsedBody.data.writing_time_delta_seconds,
        clientVersion,
      },
      serviceContext,
    );

    if (!result.success) {
      return createTypedErrorResponse(mapServiceErrorToStatus(result.error.code), result.error);
    }

    return NextResponse.json(
      {
        data: {
          saved_at: result.data.savedAt,
          version: result.data.version,
        },
      },
      { status: 200 },
    );
  } catch (error: unknown) {
    if (error instanceof AuthError) {
      return createTypedErrorResponse(error.status, { code: error.code, message: error.message });
    }

    logger.error(
      "episodes_route.patch.unexpected_error",
      { workId: parsedParams.data.workId, episodeId: parsedParams.data.episodeId },
      error,
    );

    return createTypedErrorResponse(500, {
      code: "UNEXPECTED_ERROR",
      message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
    });
  }
}
