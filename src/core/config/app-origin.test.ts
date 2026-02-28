import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveAppOrigin } from "@/core/config/app-origin";

describe("resolveAppOrigin", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns request origin in non-production even when NEXT_PUBLIC_APP_URL exists", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://revis.example.com/some/path?foo=bar");
    vi.stubEnv("NODE_ENV", "development");

    expect(resolveAppOrigin("http://192.168.0.126:3000")).toBe(
      "http://192.168.0.126:3000",
    );
  });

  it("returns configured app origin in production when NEXT_PUBLIC_APP_URL is valid", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://revis.example.com/some/path?foo=bar");
    vi.stubEnv("NODE_ENV", "production");

    expect(resolveAppOrigin("http://localhost:3000")).toBe("https://revis.example.com");
  });

  it("throws in production when NEXT_PUBLIC_APP_URL is missing or invalid", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "::::invalid-url::::");

    expect(() => resolveAppOrigin("http://malicious.example")).toThrow(
      "NEXT_PUBLIC_APP_URL must be set to a valid URL in production",
    );
  });

  it("returns request origin on Vercel preview deployments even when config is invalid", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "::::invalid-url::::");

    expect(resolveAppOrigin("https://revis-preview.vercel.app")).toBe(
      "https://revis-preview.vercel.app",
    );
  });

  it("falls back to VERCEL_URL origin on preview when request origin is invalid", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("VERCEL_URL", "revis-q5cw2gh0u-hegone1s-projects.vercel.app");

    expect(resolveAppOrigin("not-a-url")).toBe(
      "https://revis-q5cw2gh0u-hegone1s-projects.vercel.app",
    );
  });

  it("returns request origin when NEXT_PUBLIC_APP_URL is missing", () => {
    expect(resolveAppOrigin("http://localhost:3000")).toBe("http://localhost:3000");
  });

  it("returns configured origin when request origin is invalid and config is valid", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://revis.example.com");

    expect(resolveAppOrigin("not-a-url")).toBe("https://revis.example.com");
  });

  it("returns localhost fallback when both origins are invalid", () => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "::::invalid-url::::");

    expect(resolveAppOrigin("not-a-url")).toBe("http://localhost:3000");
  });
});
