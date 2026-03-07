import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  classifyExtractSettingsCandidateWithLlm,
  ExtractSettingsLlmTerminalError,
  ExtractSettingsLlmResponseInvalidError,
} from "@/core/ai/extract-settings-client";

function createResponsesApiResponse(overrides?: {
  status?: number;
  body?: unknown;
}) {
  return new Response(
    JSON.stringify(
      overrides?.body ?? {
        status: "completed",
        model: "gpt-5-nano",
        output: [
          {
            type: "message",
            content: [
              {
                type: "output_text",
                text: JSON.stringify({
                  decision: "update_entry",
                  matchedEntryId: "11111111-1111-4111-8111-111111111111",
                  normalizedName: null,
                  reasoning: "기존 설정과 동일한 대상을 가리킵니다.",
                }),
              },
            ],
          },
        ],
        usage: {
          input_tokens: 120,
          input_tokens_details: {
            cached_tokens: 80,
          },
          output_tokens: 24,
          total_tokens: 144,
        },
      },
    ),
    {
      status: overrides?.status ?? 200,
      headers: { "Content-Type": "application/json" },
    },
  );
}

describe("classifyExtractSettingsCandidateWithLlm", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    process.env.OPENAI_API_KEY = "test-openai-key";
  });

  it("requests the Responses API with strict json schema and parses structured output", async () => {
    const fetchMock = vi.fn().mockResolvedValue(createResponsesApiResponse());
    vi.stubGlobal("fetch", fetchMock);

    const result = await classifyExtractSettingsCandidateWithLlm({
      jobId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      systemPrompt: "system prompt",
      userPrompt: "user prompt",
      promptCacheKey: "extract-settings:test-cache-key",
      narrowedCandidates: [
        {
          id: "11111111-1111-4111-8111-111111111111",
          category: "character",
          name: "김도현",
          description: "주인공",
          relevanceScore: 0.72,
        },
      ],
    });

    expect(result).toEqual({
      decision: "update_entry",
      matchedEntryId: "11111111-1111-4111-8111-111111111111",
      normalizedName: null,
      reasoning: "기존 설정과 동일한 대상을 가리킵니다.",
      model: "gpt-5-nano",
      tokenUsage: {
        promptTokens: 120,
        completionTokens: 24,
        cachedTokens: 80,
        totalTokens: 144,
      },
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const requestBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(requestBody.model).toBe("gpt-5-nano");
    expect(requestBody.instructions).toBe("system prompt");
    expect(requestBody.input).toBe("user prompt");
    expect(requestBody.prompt_cache_key).toBe("extract-settings:test-cache-key");
    expect(requestBody.text.format.type).toBe("json_schema");
    expect(requestBody.text.format.name).toBe("extract_settings_decision");
    expect(requestBody.text.format.strict).toBe(true);
    expect(requestBody.text.format.schema.additionalProperties).toBe(false);
    expect(requestBody.text.format.schema.required).toEqual([
      "decision",
      "matchedEntryId",
      "normalizedName",
      "reasoning",
    ]);
  });

  it("throws when OpenAI returns rate-limit status", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      createResponsesApiResponse({
        status: 429,
        body: {
          error: {
            message: "Rate limit exceeded",
          },
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      classifyExtractSettingsCandidateWithLlm({
        jobId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        systemPrompt: "system prompt",
        userPrompt: "user prompt",
        promptCacheKey: "extract-settings:test-cache-key",
        narrowedCandidates: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            category: "character",
            name: "김도현",
            description: null,
            relevanceScore: 0.72,
          },
        ],
      }),
    ).rejects.toThrow("OPENAI_RATE_LIMIT");
  });

  it("preserves upstream 5xx classification when the error body is not json", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response("upstream exploded", {
        status: 503,
        headers: { "Content-Type": "text/plain" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      classifyExtractSettingsCandidateWithLlm({
        jobId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        systemPrompt: "system prompt",
        userPrompt: "user prompt",
        promptCacheKey: "extract-settings:test-cache-key",
        narrowedCandidates: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            category: "character",
            name: "김도현",
            description: null,
            relevanceScore: 0.72,
          },
        ],
      }),
    ).rejects.toThrow("OPENAI_API_ERROR_503");
  });

  it("throws a permanent invalid-response error when the structured output is unusable", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      createResponsesApiResponse({
        body: {
          status: "completed",
          model: "gpt-5-nano",
          output: [
            {
              type: "message",
              content: [
                {
                  type: "output_text",
                  text: JSON.stringify({
                    decision: "update_entry",
                    matchedEntryId: null,
                    normalizedName: null,
                    reasoning: "선택 불가",
                  }),
                },
              ],
            },
          ],
          usage: {
            input_tokens: 20,
            output_tokens: 5,
            total_tokens: 25,
          },
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      classifyExtractSettingsCandidateWithLlm({
        jobId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        systemPrompt: "system prompt",
        userPrompt: "user prompt",
        promptCacheKey: "extract-settings:test-cache-key",
        narrowedCandidates: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            category: "character",
            name: "김도현",
            description: null,
            relevanceScore: 0.72,
          },
        ],
      }),
    ).rejects.toBeInstanceOf(ExtractSettingsLlmResponseInvalidError);
  });

  it("rejects new-entry decisions without normalized names", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      createResponsesApiResponse({
        body: {
          status: "completed",
          model: "gpt-5-nano",
          output: [
            {
              type: "message",
              content: [
                {
                  type: "output_text",
                  text: JSON.stringify({
                    decision: "new_entry",
                    matchedEntryId: null,
                    normalizedName: null,
                    reasoning: "새 항목으로 보입니다.",
                  }),
                },
              ],
            },
          ],
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      classifyExtractSettingsCandidateWithLlm({
        jobId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        systemPrompt: "system prompt",
        userPrompt: "user prompt",
        promptCacheKey: "extract-settings:test-cache-key",
        narrowedCandidates: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            category: "character",
            name: "김도현",
            description: null,
            relevanceScore: 0.72,
          },
        ],
      }),
    ).rejects.toBeInstanceOf(ExtractSettingsLlmResponseInvalidError);
  });

  it("rejects non-update decisions that still include matchedEntryId", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      createResponsesApiResponse({
        body: {
          status: "completed",
          model: "gpt-5-nano",
          output: [
            {
              type: "message",
              content: [
                {
                  type: "output_text",
                  text: JSON.stringify({
                    decision: "skip",
                    matchedEntryId: "11111111-1111-4111-8111-111111111111",
                    normalizedName: null,
                    reasoning: "건너뜁니다.",
                  }),
                },
              ],
            },
          ],
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      classifyExtractSettingsCandidateWithLlm({
        jobId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        systemPrompt: "system prompt",
        userPrompt: "user prompt",
        promptCacheKey: "extract-settings:test-cache-key",
        narrowedCandidates: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            category: "character",
            name: "김도현",
            description: null,
            relevanceScore: 0.72,
          },
        ],
      }),
    ).rejects.toBeInstanceOf(ExtractSettingsLlmResponseInvalidError);
  });

  it("classifies incomplete responses as terminal failures instead of silent invalid skips", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      createResponsesApiResponse({
        body: {
          status: "incomplete",
          incomplete_details: {
            reason: "max_output_tokens",
          },
          model: "gpt-5-nano",
          output: [],
          usage: {
            input_tokens: 20,
            output_tokens: 5,
            total_tokens: 25,
          },
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      classifyExtractSettingsCandidateWithLlm({
        jobId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        systemPrompt: "system prompt",
        userPrompt: "user prompt",
        promptCacheKey: "extract-settings:test-cache-key",
        narrowedCandidates: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            category: "character",
            name: "김도현",
            description: null,
            relevanceScore: 0.72,
          },
        ],
      }),
    ).rejects.toMatchObject({
      code: "EXTRACT_SETTINGS_LLM_INCOMPLETE",
      category: "permanent",
      retryable: false,
    } satisfies Partial<ExtractSettingsLlmTerminalError>);
  });

  it("classifies failed responses as terminal failures instead of invalid-output skips", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      createResponsesApiResponse({
        body: {
          status: "failed",
          model: "gpt-5-nano",
          output: [],
          usage: {
            input_tokens: 20,
            output_tokens: 0,
            total_tokens: 20,
          },
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      classifyExtractSettingsCandidateWithLlm({
        jobId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        systemPrompt: "system prompt",
        userPrompt: "user prompt",
        promptCacheKey: "extract-settings:test-cache-key",
        narrowedCandidates: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            category: "character",
            name: "김도현",
            description: null,
            relevanceScore: 0.72,
          },
        ],
      }),
    ).rejects.toMatchObject({
      code: "EXTRACT_SETTINGS_LLM_FAILED",
      category: "permanent",
      retryable: false,
    } satisfies Partial<ExtractSettingsLlmTerminalError>);
  });

  it("classifies refusal responses as terminal failures", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      createResponsesApiResponse({
        body: {
          status: "completed",
          model: "gpt-5-nano",
          output: [
            {
              type: "message",
              content: [
                {
                  type: "refusal",
                  refusal: "안전 정책상 답변할 수 없습니다.",
                },
              ],
            },
          ],
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      classifyExtractSettingsCandidateWithLlm({
        jobId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        systemPrompt: "system prompt",
        userPrompt: "user prompt",
        promptCacheKey: "extract-settings:test-cache-key",
        narrowedCandidates: [
          {
            id: "11111111-1111-4111-8111-111111111111",
            category: "character",
            name: "김도현",
            description: null,
            relevanceScore: 0.72,
          },
        ],
      }),
    ).rejects.toMatchObject({
      code: "EXTRACT_SETTINGS_LLM_REFUSED",
      category: "permanent",
      retryable: false,
    } satisfies Partial<ExtractSettingsLlmTerminalError>);
  });
});
