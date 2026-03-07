import type { ApiError } from "@/core/types/api-error";
import { createUnexpectedApiError } from "@/core/types/api-error";
import { RepositoryError } from "@/core/db/repository-error";
import { ANALYSIS_JOB_ACTIVE_LIMIT } from "@/core/types/analysis-job";

/**
 * Builds the fallback error used for unexpected analysis job failures.
 */
export function createUnexpectedError(): ApiError {
  return createUnexpectedApiError();
}

/**
 * Builds the standardized not-found error for analysis jobs.
 */
export function createAnalysisJobNotFoundError(): ApiError {
  return {
    code: "NOT_FOUND",
    message: "분석 잡을 찾을 수 없습니다.",
  };
}

/**
 * Builds the standardized active-job-limit error.
 */
export function createActiveAnalysisJobLimitExceededError(): ApiError {
  return {
    code: "ACTIVE_JOB_LIMIT_EXCEEDED",
    message: `동시에 처리 중인 분석 작업은 ${ANALYSIS_JOB_ACTIVE_LIMIT}개까지 가능합니다.`,
    details: {
      limit: ANALYSIS_JOB_ACTIVE_LIMIT,
    },
  };
}

/**
 * Builds the standardized unsupported-type error.
 */
export function createUnsupportedAnalysisJobTypeError(
  type?: string,
): ApiError {
  return {
    code: "UNSUPPORTED_ANALYSIS_JOB_TYPE",
    message: "아직 지원하지 않는 분석 작업입니다.",
    ...(type
      ? {
          details: {
            type,
          },
        }
      : {}),
  };
}

/**
 * Builds the standardized worker-auth error.
 */
export function createAnalysisWorkerUnauthorizedError(): ApiError {
  return {
    code: "UNAUTHORIZED",
    message: "내부 워커 인증에 실패했습니다.",
  };
}

/**
 * Maps repository-layer analysis job failures to API-safe error payloads.
 */
export function mapAnalysisJobRepositoryErrorToApiError(
  error: RepositoryError,
): ApiError {
  if (
    error.details?.hint === "ANALYSIS_JOB_ACTIVE_LIMIT_EXCEEDED" ||
    error.code === "ANALYSIS_JOB_ACTIVE_LIMIT_EXCEEDED"
  ) {
    return createActiveAnalysisJobLimitExceededError();
  }

  if (
    error.details?.hint === "ANALYSIS_JOB_TYPE_NOT_ENABLED" ||
    error.code === "ANALYSIS_JOB_TYPE_NOT_ENABLED"
  ) {
    const type =
      typeof error.details?.details === "string"
        ? error.details.details.replace(/^type=/, "")
        : undefined;

    return createUnsupportedAnalysisJobTypeError(type);
  }

  if (
    error.details?.hint === "ANALYSIS_JOB_EPISODE_NOT_FOUND" ||
    error.code === "ANALYSIS_JOB_EPISODE_NOT_FOUND"
  ) {
    return {
      code: "NOT_FOUND",
      message: "회차를 찾을 수 없습니다.",
    };
  }

  if (error.dbCode === "42501" || error.dbCode === "23503") {
    return {
      code: "NOT_FOUND",
      message: "작품을 찾을 수 없습니다.",
    };
  }

  return createUnexpectedError();
}
