/**
 * Represents a standardized backend error payload.
 */
export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

/**
 * Represents a typed success or failure result for server boundaries.
 */
export type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: ApiError };
