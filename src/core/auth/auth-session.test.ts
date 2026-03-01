// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import {
  AuthError,
  assertUserOwnsResource,
  getAuthUserOrNull,
  requireAuth,
  requireAuthWithClient,
} from "@/core/auth/auth-session";

type FakeSupabaseUser = {
  id: string;
  email?: string | null;
};

type FakeGetSessionResult = {
  data: {
    session: {
      user: FakeSupabaseUser;
    } | null;
  };
  error: {
    message: string;
  } | null;
};

describe("getAuthUserOrNull", () => {
  it("returns an authenticated user shape when session user exists", async () => {
    const authenticatedUser = await getAuthUserOrNull({
      createServerClient: async () => ({
        auth: {
          getSession: async (): Promise<FakeGetSessionResult> => ({
            data: {
              session: {
                user: {
                  id: "user-1",
                  email: "author@example.com",
                },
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
          getSession: async (): Promise<FakeGetSessionResult> => ({
            data: {
              session: null,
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
            getSession: async (): Promise<FakeGetSessionResult> => ({
              data: {
                session: null,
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
    const getSession = vi.fn(async (): Promise<FakeGetSessionResult> => ({
      data: {
        session: {
          user: {
            id: "user-2",
            email: "writer@example.com",
          },
        },
      },
      error: null,
    }));

    const fakeSupabaseClient = {
      auth: {
        getSession,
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
    expect(getSession).toHaveBeenCalledTimes(1);
  });
});

describe("assertUserOwnsResource", () => {
  it("throws FORBIDDEN when user ids are different", () => {
    expect(() => assertUserOwnsResource("user-1", "user-2")).toThrow(AuthError);
    expect(() => assertUserOwnsResource("user-1", "user-2")).toThrow("권한이 없습니다");
  });
});
