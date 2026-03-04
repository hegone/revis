import type { ApiError } from "@/core/types/api-error";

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
 * Builds a standardized not-found error for codex entries.
 */
export function createCodexEntryNotFoundError(): ApiError {
  return {
    code: "NOT_FOUND",
    message: "설정을 찾을 수 없습니다.",
  };
}

/**
 * Builds a standardized not-found error for works.
 */
export function createWorkNotFoundError(): ApiError {
  return {
    code: "NOT_FOUND",
    message: "작품을 찾을 수 없습니다.",
  };
}
