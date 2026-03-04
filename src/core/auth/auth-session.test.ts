// @vitest-environment node
import { headers } from "next/headers";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  PROXY_AUTH_USER_EMAIL_HEADER,
  PROXY_AUTH_TRUSTED_HEADER,
  PROXY_AUTH_USER_ID_HEADER,
} from "@/core/auth/proxy-auth-headers";
import { createServerSupabaseClient } from "@/core/db/supabase/server";
import {
  AuthError,
  assertUserOwnsResource,
  getAuthUserOrNull,
  requireAuth,
  requireAuthWithClient,
} from "@/core/auth/auth-session";

vi.mock("next/headers", () => ({
  headers: vi.fn(),
}));

vi.mock("@/core/db/supabase/server", () => ({
  createServerSupabaseClient: vi.fn(),
}));

type FakeSupabaseUser = {
  id: string;
  email?: string | null;
};

type FakeGetUserResult = {
  data: {
    user: FakeSupabaseUser | null;
  };
  error: {
    message: string;
  } | null;
};

beforeEach(() => {
  vi.clearAllMocks();
});

describe("getAuthUserOrNull", () => {
  it("returns an authenticated user shape when session user exists", async () => {
    const authenticatedUser = await getAuthUserOrNull({
      createServerClient: async () => ({
        auth: {
          getUser: async (): Promise<FakeGetUserResult> => ({
            data: {
              user: {
                id: "user-1",
                email: "author@example.com",
              },
            },
            error: null,
          }),
        },
      }),
    });

    expect(authenticatedUser).toEqual({
      id: "user-1",
      email: "author@example.com",
    });
  });

  it("returns null when Supabase reports an auth error", async () => {
    const authenticatedUser = await getAuthUserOrNull({
      createServerClient: async () => ({
        auth: {
          getUser: async (): Promise<FakeGetUserResult> => ({
            data: {
              user: null,
            },
            error: {
              message: "missing session",
            },
          }),
        },
      }),
    });

    expect(authenticatedUser).toBeNull();
  });

  it("returns null when server client creation throws", async () => {
    const authenticatedUser = await getAuthUserOrNull({
      createServerClient: async () => {
        throw new Error("Missing env");
      },
    });

    expect(authenticatedUser).toBeNull();
  });

  it("returns trusted proxy user when proxy trust mode is enabled", async () => {
    const getUser = vi.fn(async (): Promise<FakeGetUserResult> => ({
      data: {
        user: {
          id: "unexpected-id",
          email: "unexpected@example.com",
        },
      },
      error: null,
    }));

    vi.mocked(createServerSupabaseClient).mockResolvedValue({
      auth: {
        getUser,
      },
    } as never);
    vi.mocked(headers).mockResolvedValue({
      get(name: string) {
        if (name === PROXY_AUTH_TRUSTED_HEADER) {
          return "1";
        }

        if (name === PROXY_AUTH_USER_ID_HEADER) {
          return "user-from-proxy";
        }

        if (name === PROXY_AUTH_USER_EMAIL_HEADER) {
          return "proxy@example.com";
        }

        return null;
      },
    } as never);

    const authenticatedUser = await getAuthUserOrNull({
      trustProxyHeaders: true,
    });

    expect(authenticatedUser).toEqual({
      id: "user-from-proxy",
      email: "proxy@example.com",
    });
    expect(getUser).not.toHaveBeenCalled();
  });

  it("falls back to auth.getUser when trusted marker header is missing", async () => {
    const getUser = vi.fn(async (): Promise<FakeGetUserResult> => ({
      data: {
        user: {
          id: "session-user-id",
          email: "session@example.com",
        },
      },
      error: null,
    }));

    vi.mocked(createServerSupabaseClient).mockResolvedValue({
      auth: {
        getUser,
      },
    } as never);
    vi.mocked(headers).mockResolvedValue({
      get(name: string) {
        if (name === PROXY_AUTH_USER_ID_HEADER) {
          return "spoofed-user-id";
        }

        if (name === PROXY_AUTH_USER_EMAIL_HEADER) {
          return "spoofed@example.com";
        }

        return null;
      },
    } as never);

    const authenticatedUser = await getAuthUserOrNull({
      trustProxyHeaders: true,
    });

    expect(authenticatedUser).toEqual({
      id: "session-user-id",
      email: "session@example.com",
    });
    expect(getUser).toHaveBeenCalledTimes(1);
  });

  it("rethrows Next.js dynamic server usage errors", async () => {
    const dynamicServerUsageError = new Error(
      "Dynamic server usage: Route /dashboard couldn't be rendered statically because it used `cookies`.",
    ) as Error & { digest: string };

    dynamicServerUsageError.digest = "DYNAMIC_SERVER_USAGE";

    await expect(
      getAuthUserOrNull({
        createServerClient: async () => {
          throw dynamicServerUsageError;
        },
      }),
    ).rejects.toBe(dynamicServerUsageError);
  });
});

describe("requireAuth", () => {
  it("throws UNAUTHORIZED when no authenticated user exists", async () => {
    await expect(
      requireAuth({
        createServerClient: async () => ({
          auth: {
            getUser: async (): Promise<FakeGetUserResult> => ({
              data: {
                user: null,
              },
              error: null,
            }),
          },
        }),
      }),
    ).rejects.toMatchObject({
      code: "UNAUTHORIZED",
      status: 401,
    });
  });
});

describe("requireAuthWithClient", () => {
  it("returns authenticated user and reuses the created server client", async () => {
    const getUser = vi.fn(async (): Promise<FakeGetUserResult> => ({
      data: {
        user: {
          id: "user-2",
          email: "writer@example.com",
        },
      },
      error: null,
    }));

    const fakeSupabaseClient = {
      auth: {
        getUser,
      },
    };

    const authSession = await requireAuthWithClient({
      createServerClient: async () => fakeSupabaseClient,
    });

    expect(authSession.user).toEqual({
      id: "user-2",
      email: "writer@example.com",
    });
    expect(authSession.supabaseClient).toBe(fakeSupabaseClient);
    expect(getUser).toHaveBeenCalledTimes(1);
  });
});

describe("assertUserOwnsResource", () => {
  it("throws FORBIDDEN when user ids are different", () => {
    expect(() => assertUserOwnsResource("user-1", "user-2")).toThrow(AuthError);
    expect(() => assertUserOwnsResource("user-1", "user-2")).toThrow("권한이 없습니다");
  });
});
