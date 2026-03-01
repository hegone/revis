import type { PostgrestError } from "@supabase/supabase-js";
import { RepositoryError } from "@/core/db/repository-error";

/**
 * Creates a normalized repository error from a PostgREST error payload.
 */
export function createRepositoryError(
  code: string,
  message: string,
  postgrestError: PostgrestError | null,
): RepositoryError {
  return new RepositoryError(code, message, postgrestError?.code, {
    hint: postgrestError?.hint ?? undefined,
    details: postgrestError?.details ?? undefined,
  });
}
