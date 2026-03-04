import { headers } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import {
  PROXY_AUTH_USER_EMAIL_HEADER,
  PROXY_AUTH_USER_ID_HEADER,
  PROXY_AUTH_TRUSTED_HEADER,
} from "@/core/auth/proxy-auth-headers";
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
 * Represents the full request-scoped Supabase server client.
 */
export type ServerSupabaseClient = Awaited<
  ReturnType<typeof createServerSupabaseClient>
>;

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
export interface AuthDependencies<TClient extends ServerAuthClient = ServerSupabaseClient> {
  createServerClient?: () => Promise<TClient>;
  trustProxyHeaders?: boolean;
}

/**
 * Represents the authenticated session payload with the request-scoped client.
 */
export interface AuthSessionWithClient<TClient extends ServerAuthClient = ServerSupabaseClient> {
  user: AuthenticatedUser;
  supabaseClient: TClient;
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

function resolveCreateServerClient<TClient extends ServerAuthClient>(
  dependencies: AuthDependencies<TClient>,
): () => Promise<TClient> {
  if (dependencies.createServerClient) {
    return dependencies.createServerClient;
  }

  return createServerSupabaseClient as unknown as () => Promise<TClient>;
}

async function loadAuthSessionWithClientOrNull<
  TClient extends ServerAuthClient = ServerSupabaseClient,
>(
  createServerClient: () => Promise<TClient>,
): Promise<AuthSessionWithClient<TClient> | null> {
  const supabaseClient = await createServerClient();
  // getUser() verifies the JWT against the Supabase Auth server and
  // refreshes expired tokens. RLS enforces authorization on every query.
  const { data, error } = await supabaseClient.auth.getUser();

  if (error || !data.user) {
    return null;
  }

  return {
    user: {
      id: data.user.id,
      email: data.user.email ?? null,
    },
    supabaseClient,
  };
}

const getDefaultAuthSessionWithClientOrNull = cache(
  async (
    trustProxyHeaders: boolean,
  ): Promise<AuthSessionWithClient<ServerSupabaseClient> | null> => {
    const supabaseClient = await createServerSupabaseClient();

    if (trustProxyHeaders) {
      const requestHeaders = await headers();
      const trustedByProxy = requestHeaders.get(PROXY_AUTH_TRUSTED_HEADER) === "1";
      const trustedUserId = requestHeaders.get(PROXY_AUTH_USER_ID_HEADER);

      if (trustedByProxy && trustedUserId) {
        const trustedEmail = requestHeaders.get(PROXY_AUTH_USER_EMAIL_HEADER);
        return {
          user: {
            id: trustedUserId,
            email: trustedEmail && trustedEmail.length > 0 ? trustedEmail : null,
          },
          supabaseClient,
        };
      }
    }

    return loadAuthSessionWithClientOrNull(async () => supabaseClient);
  },
);

async function getAuthSessionWithClientOrNull<
  TClient extends ServerAuthClient = ServerSupabaseClient,
>(
  dependencies: AuthDependencies<TClient> = {},
): Promise<AuthSessionWithClient<TClient> | null> {
  try {
    if (!dependencies.createServerClient) {
      return (await getDefaultAuthSessionWithClientOrNull(
        dependencies.trustProxyHeaders === true,
      )) as
        | AuthSessionWithClient<TClient>
        | null;
    }

    return await loadAuthSessionWithClientOrNull(
      resolveCreateServerClient(dependencies),
    );
  } catch (error) {
    // Preserve Next.js framework-controlled errors (redirect/notFound/dynamic APIs)
    // so static prerender can correctly bail out to dynamic rendering.
    unstable_rethrow(error);
    logger.warn("auth_session.get_user_failed", undefined, error);
    return null;
  }
}

/**
 * Loads the current authenticated user from the request session.
 *
 * Returns `null` when no valid session user can be resolved.
 */
export async function getAuthUserOrNull<
  TClient extends ServerAuthClient = ServerSupabaseClient,
>(
  dependencies: AuthDependencies<TClient> = {},
): Promise<AuthenticatedUser | null> {
  const authSession = await getAuthSessionWithClientOrNull(dependencies);
  return authSession?.user ?? null;
}

/**
 * Resolves the authenticated user or throws a typed unauthorized error.
 */
export async function requireAuth<
  TClient extends ServerAuthClient = ServerSupabaseClient,
>(
  dependencies: AuthDependencies<TClient> = {},
): Promise<AuthenticatedUser> {
  const authenticatedUser = await getAuthUserOrNull(dependencies);

  if (!authenticatedUser) {
    throw new AuthError("UNAUTHORIZED", 401, "인증이 필요합니다");
  }

  return authenticatedUser;
}

/**
 * Resolves the authenticated user and reuses the same request-scoped Supabase client.
 */
export async function requireAuthWithClient<
  TClient extends ServerAuthClient = ServerSupabaseClient,
>(
  dependencies: AuthDependencies<TClient> = {},
): Promise<AuthSessionWithClient<TClient>> {
  const authSession = await getAuthSessionWithClientOrNull(dependencies);

  if (!authSession) {
    throw new AuthError("UNAUTHORIZED", 401, "인증이 필요합니다");
  }

  return authSession;
}

/**
 * Verifies that the authenticated user owns the target resource.
 */
export function assertUserOwnsResource(resourceUserId: string, currentUserId: string): void {
  if (resourceUserId !== currentUserId) {
    throw new AuthError("FORBIDDEN", 403, "권한이 없습니다");
  }
}
