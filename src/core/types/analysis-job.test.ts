import { describe, expect, it } from "vitest";
import {
  analysisJobRecordSchema,
  analysisTypeSchema,
  tokenUsageSchema,
} from "@/core/types/analysis-job";

describe("analysis job types", () => {
  it("parses proofread analysis job records", () => {
    const parsed = analysisJobRecordSchema.parse({
      id: "9341cb31-56a0-4b15-b447-5b4ca4683139",
      work_id: "bc55f444-d36f-4c15-a6c0-f433f920d11d",
      user_id: "1d5c453a-4946-444a-8b75-3228f2950418",
      episode_id: "bf5ee78d-79bb-4ce9-b931-d0428177bfb4",
      type: "proofread",
      status: "completed",
      input_params: { source: "episode" },
      input_hash: "abc123",
      result: { corrections: [] },
      model: "gpt-5-nano",
      token_usage: {
        prompt_tokens: 120,
        completion_tokens: 40,
        cached_tokens: 10,
      },
      error: null,
      retry_count: 0,
      max_retries: 2,
      created_at: "2026-03-06T16:00:00.000Z",
      started_at: "2026-03-06T16:00:01.000Z",
      finished_at: "2026-03-06T16:00:03.000Z",
      estimated_cost_krw: null,
    });

    expect(parsed.type).toBe("proofread");
    expect(parsed.token_usage).toEqual({
      prompt_tokens: 120,
      completion_tokens: 40,
      cached_tokens: 10,
    });
  });

  it("accepts the supported analysis types", () => {
    expect(analysisTypeSchema.parse("batch_import_parse")).toBe("batch_import_parse");
    expect(analysisTypeSchema.parse("foreshadow_check")).toBe("foreshadow_check");
  });

  it("rejects invalid token usage payloads", () => {
    const parsed = tokenUsageSchema.safeParse({
      prompt_tokens: 1,
      completion_tokens: -1,
    });

    expect(parsed.success).toBe(false);
  });
});
