import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { AuthError, requireAuthWithClient } from "@/core/auth/auth-session";
import { createServerSupabaseClient } from "@/core/db/supabase/server";
import { getAnalysisJobInputSchema } from "@/core/types/analysis-job";
import { logger } from "@/core/utils/logger";
import {
  createTypedErrorResponse,
  createValidationErrorResponse,
  mapServiceErrorToStatus,
} from "@/core/utils/api-route-helpers";
import { getAnalysisJobForUser } from "@/features/analysis/services/analysis-job-service";

async function createContext() {
  return requireAuthWithClient({
    createServerClient: createServerSupabaseClient,
  });
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ jobId: string }> },
) {
  const params = await context.params;
  const parsedParams = getAnalysisJobInputSchema.safeParse(params);
  if (!parsedParams.success) {
    return createValidationErrorResponse(
      parsedParams.error.issues[0]?.message ?? "요청 파라미터가 올바르지 않습니다.",
    );
  }

  try {
    const serviceContext = await createContext();
    const result = await getAnalysisJobForUser(parsedParams.data, serviceContext);

    if (!result.success) {
      return createTypedErrorResponse(
        mapServiceErrorToStatus(result.error.code),
        result.error,
      );
    }

    return NextResponse.json(
      {
        data: {
          job: {
            id: result.data.job.id,
            workId: result.data.job.workId,
            episodeId: result.data.job.episodeId,
            type: result.data.job.type,
            status: result.data.job.status,
            resultSummary: result.data.job.resultSummary,
            tokenUsage: result.data.job.tokenUsage,
            error: result.data.job.error,
            retryCount: result.data.job.retryCount,
            maxRetries: result.data.job.maxRetries,
            createdAt: result.data.job.createdAt,
            startedAt: result.data.job.startedAt,
            finishedAt: result.data.job.finishedAt,
          },
        },
      },
      { status: 200 },
    );
  } catch (error: unknown) {
    if (error instanceof AuthError) {
      return createTypedErrorResponse(error.status, {
        code: error.code,
        message: error.message,
      });
    }

    logger.error(
      "analysis_job_route.get.unexpected_error",
      { jobId: parsedParams.data.jobId },
      error,
    );
    return createTypedErrorResponse(500, {
      code: "UNEXPECTED_ERROR",
      message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
    });
  }
}
