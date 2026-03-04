/**
 * Represents a standardized backend error payload.
 */
export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

/**
 * Builds the generic fallback error returned for unexpected failures.
 */
export function createUnexpectedApiError(): ApiError {
  return {
    code: "UNEXPECTED_ERROR",
    message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
  };
}

/**
 * Builds a standardized not-found error for work resources.
 */
export function createWorkNotFoundApiError(): ApiError {
  return {
    code: "NOT_FOUND",
    message: "작품을 찾을 수 없습니다.",
  };
}

/**
 * Represents a typed success or failure result for server boundaries.
 */
export type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: ApiError };
