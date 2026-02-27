import { beforeEach, describe, expect, it, vi } from "vitest";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { createServerSupabaseClient } from "./server";

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(),
}));

describe("createServerSupabaseClient", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllEnvs();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
  });

  it("applies secure cookie defaults and bridges cookie store operations", async () => {
    const cookieStore = {
      get: vi.fn().mockReturnValue({ value: "existing-token" }),
      set: vi.fn(),
    };

    vi.mocked(cookies).mockResolvedValue(cookieStore as never);
    vi.mocked(createServerClient).mockReturnValue({ auth: {} } as never);

    await createServerSupabaseClient();

    expect(createServerClient).toHaveBeenCalledTimes(1);
    expect(createServerClient).toHaveBeenCalledWith(
      "https://example.supabase.co",
      "anon-key",
      expect.objectContaining({
        cookieOptions: expect.objectContaining({
          path: "/",
          sameSite: "lax",
          httpOnly: true,
          secure: false,
        }),
      }),
    );

    const options = vi.mocked(createServerClient).mock.calls[0]?.[2];
    const cookieAdapter = options?.cookies as unknown as {
      get: (name: string) => string | undefined;
      set: (name: string, value: string, options?: Record<string, unknown>) => void;
      remove: (name: string, options?: Record<string, unknown>) => void;
    };

    expect(cookieAdapter.get("sb:token")).toBe("existing-token");

    cookieAdapter.set("sb:token", "new-token", { path: "/" });
    expect(cookieStore.set).toHaveBeenCalledWith({
      name: "sb:token",
      value: "new-token",
      path: "/",
    });

    cookieAdapter.remove("sb:token", { path: "/" });
    expect(cookieStore.set).toHaveBeenCalledWith({
      name: "sb:token",
      value: "",
      path: "/",
      maxAge: 0,
    });
  });
});
