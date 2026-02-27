import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveAppOrigin } from "@/core/config/app-origin";

describe("resolveAppOrigin", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns configured app origin when NEXT_PUBLIC_APP_URL is a valid URL", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://revis.example.com/some/path?foo=bar");

    expect(resolveAppOrigin("http://localhost:3000")).toBe("https://revis.example.com");
  });

  it("returns fallback origin when NEXT_PUBLIC_APP_URL is missing", () => {
    expect(resolveAppOrigin("http://localhost:3000")).toBe("http://localhost:3000");
  });

  it("returns fallback origin when NEXT_PUBLIC_APP_URL is invalid", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "::::invalid-url::::");

    expect(resolveAppOrigin("http://localhost:3000")).toBe("http://localhost:3000");
  });
});
