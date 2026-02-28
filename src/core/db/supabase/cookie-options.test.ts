import { beforeEach, describe, expect, it, vi } from "vitest";
import { getSupabaseSessionCookieOptions } from "./cookie-options";

describe("getSupabaseSessionCookieOptions", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
  });

  it("enables Secure cookies in production by default", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SESSION_COOKIE_SECURE", "");

    expect(getSupabaseSessionCookieOptions()).toMatchObject({
      path: "/",
      sameSite: "lax",
      httpOnly: true,
      secure: true,
    });
  });

  it("disables Secure cookies outside production by default", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("SESSION_COOKIE_SECURE", "");

    expect(getSupabaseSessionCookieOptions()).toMatchObject({
      secure: false,
      httpOnly: true,
      sameSite: "lax",
    });
  });

  it("allows explicit SESSION_COOKIE_SECURE override", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SESSION_COOKIE_SECURE", "false");

    expect(getSupabaseSessionCookieOptions()).toMatchObject({
      secure: false,
      httpOnly: true,
      sameSite: "lax",
    });
  });
});
