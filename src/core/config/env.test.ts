import { describe, expect, it } from "vitest";
import {
  parseAnalysisWorkerEnvironment,
  parsePublicEnvironment,
  parseServerEnvironment,
  parseSupabaseServiceRoleEnvironment,
} from "@/core/config/env";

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

describe("parseServerEnvironment", () => {
  it("returns server variables when OPENAI_API_KEY exists", () => {
    const parsedEnvironment = parseServerEnvironment({
      OPENAI_API_KEY: "sk-test-key",
    });

    expect(parsedEnvironment).toEqual({
      OPENAI_API_KEY: "sk-test-key",
    });
  });

  it("throws when OPENAI_API_KEY is missing", () => {
    expect(() =>
      parseServerEnvironment({
        OPENAI_API_KEY: "",
      }),
    ).toThrow("OPENAI_API_KEY");
  });
});

describe("parseAnalysisWorkerEnvironment", () => {
  it("returns worker variables when ANALYSIS_WORKER_SHARED_SECRET exists", () => {
    const parsedEnvironment = parseAnalysisWorkerEnvironment({
      ANALYSIS_WORKER_SHARED_SECRET: "shared-secret",
    });

    expect(parsedEnvironment).toEqual({
      ANALYSIS_WORKER_SHARED_SECRET: "shared-secret",
    });
  });

  it("throws when ANALYSIS_WORKER_SHARED_SECRET is missing", () => {
    expect(() =>
      parseAnalysisWorkerEnvironment({
        ANALYSIS_WORKER_SHARED_SECRET: "",
      }),
    ).toThrow("ANALYSIS_WORKER_SHARED_SECRET");
  });
});

describe("parseSupabaseServiceRoleEnvironment", () => {
  it("returns service role variables when both values exist", () => {
    const parsedEnvironment = parseSupabaseServiceRoleEnvironment({
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "service-role-key",
    });

    expect(parsedEnvironment).toEqual({
      NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "service-role-key",
    });
  });

  it("throws when SUPABASE_SERVICE_ROLE_KEY is missing", () => {
    expect(() =>
      parseSupabaseServiceRoleEnvironment({
        NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY: "",
      }),
    ).toThrow("SUPABASE_SERVICE_ROLE_KEY");
  });
});
