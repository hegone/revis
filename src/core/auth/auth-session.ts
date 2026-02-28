import { createServerSupabaseClient } from "@/core/db/supabase/server";
import { logger } from "@/core/utils/logger";

type AuthErrorCode = "UNAUTHORIZED" | "FORBIDDEN";

type SupabaseAuthUser = {
  id: string;
  email?: string | null;
};

type SupabaseGetUserResult = {
  data: {
    user: SupabaseAuthUser | null;
  };
  error: {
    message: string;
  } | null;
};

type ServerAuthClient = {
  auth: {
    getUser: () => Promise<SupabaseGetUserResult>;
  };
};

/**
 * Represents the authenticated user information used by server-side boundaries.
 */
export interface AuthenticatedUser {
  id: string;
  email: string | null;
}

/**
 * Provides injectable dependencies for authentication utility functions.
 */
export interface AuthDependencies {
  createServerClient?: () => Promise<ServerAuthClient>;
}

/**
 * Represents a typed authentication or authorization failure.
 */
export class AuthError extends Error {
  code: AuthErrorCode;
  status: number;
  details?: Record<string, unknown>;

  constructor(
    code: AuthErrorCode,
    status: number,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AuthError";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

/**
 * Loads the current authenticated user from the request session.
 *
 * Returns `null` when no valid session user can be resolved.
 */
export async function getAuthUserOrNull(
  dependencies: AuthDependencies = {},
): Promise<AuthenticatedUser | null> {
  try {
    const createServerClient =
      dependencies.createServerClient ?? createServerSupabaseClient;
    const supabaseClient = await createServerClient();
    const { data, error } = await supabaseClient.auth.getUser();

    if (error || !data.user) {
      return null;
    }

    return {
      id: data.user.id,
      email: data.user.email ?? null,
    };
  } catch (error) {
    logger.warn("auth_session.get_user_failed", undefined, error);
    return null;
  }
}

/**
 * Resolves the authenticated user or throws a typed unauthorized error.
 */
export async function requireAuth(
  dependencies: AuthDependencies = {},
): Promise<AuthenticatedUser> {
  const authenticatedUser = await getAuthUserOrNull(dependencies);

  if (!authenticatedUser) {
    throw new AuthError("UNAUTHORIZED", 401, "인증이 필요합니다");
  }

  return authenticatedUser;
}

/**
 * Verifies that the authenticated user owns the target resource.
 */
export function assertUserOwnsResource(resourceUserId: string, currentUserId: string): void {
  if (resourceUserId !== currentUserId) {
    throw new AuthError("FORBIDDEN", 403, "권한이 없습니다");
  }
}
