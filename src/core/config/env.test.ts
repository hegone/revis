import { describe, expect, it } from "vitest";
import { parsePublicEnvironment } from "@/core/config/env";

describe("parsePublicEnvironment", () => {
  it("returns Supabase public variables when both values exist", () => {
    const parsedEnvironment = parsePublicEnvironment({
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key-value",
    });

    expect(parsedEnvironment).toEqual({
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key-value",
    });
  });

  it("throws when required variables are missing", () => {
    expect(() =>
      parsePublicEnvironment({
        NEXT_PUBLIC_SUPABASE_URL: "",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
      }),
    ).toThrow("NEXT_PUBLIC_SUPABASE_URL");
  });
});
