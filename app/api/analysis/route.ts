import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { AuthError, requireAuthWithClient } from "@/core/auth/auth-session";
import { createServerSupabaseClient } from "@/core/db/supabase/server";
import { enqueueAnalysisJobInputSchema } from "@/core/types/analysis-job";
import { logger } from "@/core/utils/logger";
import {
  createTypedErrorResponse,
  createValidationErrorResponse,
  mapServiceErrorToStatus,
} from "@/core/utils/api-route-helpers";
import { supportedAnalysisJobHandlers } from "@/features/analysis/services/analysis-job-handlers";
import { enqueueAnalysisJobForUser } from "@/features/analysis/services/analysis-job-service";

async function createContext() {
  return requireAuthWithClient({
    createServerClient: createServerSupabaseClient,
  });
}

export async function POST(request: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch (error: unknown) {
    logger.warn("analysis_route.post.invalid_json", undefined, error);
    return createValidationErrorResponse("요청 본문 형식이 올바르지 않습니다.");
  }

  const parsedBody = enqueueAnalysisJobInputSchema.safeParse(rawBody);
  if (!parsedBody.success) {
    return createValidationErrorResponse(
      parsedBody.error.issues[0]?.message ?? "요청 본문이 올바르지 않습니다.",
    );
  }

  try {
    const serviceContext = await createContext();
    const result = await enqueueAnalysisJobForUser(
      parsedBody.data,
      {
        ...serviceContext,
        handlers: supportedAnalysisJobHandlers,
      },
    );

    if (!result.success) {
      return createTypedErrorResponse(
        mapServiceErrorToStatus(result.error.code),
        result.error,
      );
    }

    return NextResponse.json(
      {
        data: {
          jobId: result.data.job.id,
          status: result.data.job.status,
        },
      },
      { status: 202 },
    );
  } catch (error: unknown) {
    if (error instanceof AuthError) {
      return createTypedErrorResponse(error.status, {
        code: error.code,
        message: error.message,
      });
    }

    logger.error("analysis_route.post.unexpected_error", undefined, error);
    return createTypedErrorResponse(500, {
      code: "UNEXPECTED_ERROR",
      message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
    });
  }
}
