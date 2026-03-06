import { beforeEach, describe, expect, it, vi } from "vitest";
import { completeLlm, LlmClientError } from "@/core/ai/llm-client";

function createChatCompletionResponse(overrides?: {
  status?: number;
  body?: unknown;
}) {
  return new Response(
    JSON.stringify(
      overrides?.body ?? {
        id: "chatcmpl-123",
        object: "chat.completion",
        created: 1,
        model: "gpt-5-nano",
        choices: [
          {
            index: 0,
            message: {
              role: "assistant",
              content: "{\"ok\":true}",
              refusal: null,
              annotations: [],
            },
            finish_reason: "stop",
            logprobs: null,
          },
        ],
        usage: {
          prompt_tokens: 100,
          completion_tokens: 20,
          prompt_tokens_details: {
            cached_tokens: 7,
            audio_tokens: 0,
          },
          completion_tokens_details: {
            reasoning_tokens: 0,
            audio_tokens: 0,
            accepted_prediction_tokens: 0,
            rejected_prediction_tokens: 0,
          },
          total_tokens: 120,
        },
      },
    ),
    {
      status: overrides?.status ?? 200,
      headers: { "Content-Type": "application/json" },
    },
  );
}

describe("llm client", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    process.env.OPENAI_API_KEY = "test-openai-key";
  });

  it("calls chat completions with json schema response format", async () => {
    const fetchMock = vi.fn().mockResolvedValue(createChatCompletionResponse());
    vi.stubGlobal("fetch", fetchMock);
    const consoleInfoSpy = vi.spyOn(console, "info").mockImplementation(() => {});

    const result = await completeLlm({
      model: "gpt-5-nano",
      systemPrompt: "JSON으로만 응답하세요.",
      userPrompt: "입력을 분석하세요.",
      metadata: {
        jobId: "job-123",
        analysisType: "proofread",
      },
      responseFormat: {
        type: "json_schema",
        jsonSchema: {
          name: "proofread_result",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            properties: {
              ok: { type: "boolean" },
            },
            required: ["ok"],
          },
        },
      },
      maxTokens: 500,
      temperature: 0.1,
    });

    expect(result).toEqual({
      content: "{\"ok\":true}",
      tokenUsage: {
        promptTokens: 100,
        completionTokens: 20,
        cachedTokens: 7,
      },
      model: "gpt-5-nano",
      durationMs: expect.any(Number),
    });

    const requestBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(requestBody.model).toBe("gpt-5-nano");
    expect(requestBody.max_completion_tokens).toBe(500);
    expect(requestBody.response_format).toEqual({
      type: "json_schema",
      json_schema: {
        name: "proofread_result",
        strict: true,
        schema: {
          type: "object",
          additionalProperties: false,
          properties: {
            ok: { type: "boolean" },
          },
          required: ["ok"],
        },
      },
    });

    expect(consoleInfoSpy).toHaveBeenCalledTimes(1);
    const loggedPayload = JSON.parse(String(consoleInfoSpy.mock.calls[0]?.[0]));
    expect(loggedPayload.context).toMatchObject({
      jobId: "job-123",
      analysisType: "proofread",
      model: "gpt-5-nano",
    });
  });

  it("throws LLM_RATE_LIMIT for 429 responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        createChatCompletionResponse({
          status: 429,
          body: {
            error: {
              message: "Rate limit exceeded",
            },
          },
        }),
      ),
    );

    await expect(
      completeLlm({
        model: "gpt-5-nano",
        systemPrompt: "JSON으로 응답",
        userPrompt: "테스트",
      }),
    ).rejects.toMatchObject({
      code: "LLM_RATE_LIMIT",
    } satisfies Partial<LlmClientError>);
  });

  it("throws LLM_API_ERROR for non-JSON upstream error bodies", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response("bad gateway", {
          status: 502,
          headers: { "Content-Type": "text/plain" },
        }),
      ),
    );

    await expect(
      completeLlm({
        model: "gpt-5-nano",
        systemPrompt: "JSON으로 응답",
        userPrompt: "테스트",
      }),
    ).rejects.toMatchObject({
      code: "LLM_API_ERROR",
      status: 502,
    } satisfies Partial<LlmClientError>);
  });

  it("throws LLM_API_CLIENT_ERROR for non-rate-limited 4xx responses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        createChatCompletionResponse({
          status: 400,
          body: {
            error: {
              message: "Invalid request",
            },
          },
        }),
      ),
    );

    await expect(
      completeLlm({
        model: "gpt-5-nano",
        systemPrompt: "JSON으로 응답",
        userPrompt: "테스트",
      }),
    ).rejects.toMatchObject({
      code: "LLM_API_CLIENT_ERROR",
      status: 400,
    } satisfies Partial<LlmClientError>);
  });

  it("throws LLM_TIMEOUT when the request aborts", async () => {
    vi.useFakeTimers();

    try {
      const fetchMock = vi.fn().mockImplementation((_: unknown, options?: { signal?: AbortSignal }) =>
        new Promise((_, reject) => {
          options?.signal?.addEventListener("abort", () => {
            reject(new DOMException("The operation was aborted.", "AbortError"));
          });
        }),
      );
      vi.stubGlobal("fetch", fetchMock);

      const promise = completeLlm({
        model: "gpt-5-nano",
        systemPrompt: "JSON으로 응답",
        userPrompt: "테스트",
        timeoutMs: 50,
      });
      const assertion = expect(promise).rejects.toMatchObject({
        code: "LLM_TIMEOUT",
      } satisfies Partial<LlmClientError>);

      await vi.advanceTimersByTimeAsync(51);
      await assertion;
    } finally {
      vi.useRealTimers();
    }
  });

  it("throws LLM_RESPONSE_PARSE_FAILED when choices do not include text", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        createChatCompletionResponse({
          body: {
            id: "chatcmpl-123",
            object: "chat.completion",
            created: 1,
            model: "gpt-5-nano",
            choices: [
              {
                index: 0,
                message: {
                  role: "assistant",
                  content: null,
                  refusal: "unsafe",
                  annotations: [],
                },
                finish_reason: "stop",
                logprobs: null,
              },
            ],
            usage: {
              prompt_tokens: 100,
              completion_tokens: 20,
              total_tokens: 120,
            },
          },
        }),
      ),
    );

    await expect(
      completeLlm({
        model: "gpt-5-nano",
        systemPrompt: "JSON으로 응답",
        userPrompt: "테스트",
      }),
    ).rejects.toMatchObject({
      code: "LLM_RESPONSE_PARSE_FAILED",
    } satisfies Partial<LlmClientError>);
  });
});
