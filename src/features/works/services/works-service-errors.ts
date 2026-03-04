import type { ApiError } from "@/core/types/api-error";
import { RepositoryError } from "@/features/works/data/repository-error";

/**
 * Builds the generic fallback error returned for unexpected failures.
 */
export function createUnexpectedError(): ApiError {
  return {
    code: "UNEXPECTED_ERROR",
    message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
  };
}

/**
 * Builds a standardized not-found error for work resources.
 */
export function createWorkNotFoundError(): ApiError {
  return {
    code: "NOT_FOUND",
    message: "작품을 찾을 수 없습니다.",
  };
}

/**
 * Builds a standardized not-found error for episode resources.
 */
export function createEpisodeNotFoundError(): ApiError {
  return {
    code: "NOT_FOUND",
    message: "회차를 찾을 수 없습니다.",
  };
}

/**
 * Builds a standardized validation error for episode reorder requests.
 */
export function createInvalidEpisodeReorderError(): ApiError {
  return {
    code: "REORDER_INVALID",
    message: "회차 순서 변경은 해당 작품의 모든 회차를 중복 없이 포함해야 합니다.",
  };
}

/**
 * Builds a standardized conflict error for episode status transitions.
 */
export function createStatusTransitionConflictError(): ApiError {
  return {
    code: "STATUS_TRANSITION_CONFLICT",
    message: "회차 상태가 다른 요청에서 먼저 변경되었습니다. 새로고침 후 다시 시도해주세요.",
  };
}

/**
 * Maps repository-layer errors to stable API error payloads.
 */
export function mapRepositoryErrorToApiError(error: RepositoryError): ApiError {
  if (error.code === "WORK_PLAN_LIMIT_EXCEEDED") {
    return {
      code: "PLAN_LIMIT_EXCEEDED",
      message: "무료 플랜은 작품을 1개까지만 생성할 수 있습니다.",
      details: {
        limit: 1,
        plan: "free",
      },
    };
  }

  if (error.code === "WORK_ARCHIVED") {
    return createWorkNotFoundError();
  }

  if (error.dbCode === "23505") {
    return {
      code: "EPISODE_NUMBER_CONFLICT",
      message: "같은 작품에 이미 존재하는 회차 번호입니다.",
    };
  }

  return createUnexpectedError();
}
