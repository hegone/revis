import { describe, expect, it } from "vitest";
import {
  AuthError,
  assertUserOwnsResource,
  getAuthUserOrNull,
  requireAuth,
} from "@/core/auth/auth-session";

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

describe("assertUserOwnsResource", () => {
  it("throws FORBIDDEN when user ids are different", () => {
    expect(() => assertUserOwnsResource("user-1", "user-2")).toThrow(AuthError);
    expect(() => assertUserOwnsResource("user-1", "user-2")).toThrow("권한이 없습니다");
  });
});
