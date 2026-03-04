import {
  createUnexpectedApiError,
  createWorkNotFoundApiError,
} from "@/core/types/api-error";
import type { ApiError } from "@/core/types/api-error";

/**
 * Builds the generic fallback error returned for unexpected failures.
 */
export function createUnexpectedError(): ApiError {
  return createUnexpectedApiError();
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
  return createWorkNotFoundApiError();
}
