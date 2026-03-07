import { beforeEach, describe, expect, it, vi } from "vitest";
import { generateEmbedding, generateEmbeddings } from "@/core/ai/embedding-client";
import { logger } from "@/core/utils/logger";

const EMBEDDING_DIMENSIONS = 1536;

function createEmbeddingResponse(overrides?: { status?: number; body?: unknown }) {
  return new Response(
    JSON.stringify(
      overrides?.body ?? {
        data: [
          {
            index: 0,
            embedding: Array.from({ length: EMBEDDING_DIMENSIONS }, () => 0.1),
          },
        ],
        usage: {
          prompt_tokens: 42,
          total_tokens: 42,
        },
      },
    ),
    {
      status: overrides?.status ?? 200,
      headers: { "Content-Type": "application/json" },
    },
  );
}

describe("embedding client", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    process.env.OPENAI_API_KEY = "test-openai-key";
  });

  it("requests text-embedding-3-small and returns one embedding", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        createEmbeddingResponse({
          body: {
            data: [
              {
                index: 0,
                embedding: Array.from({ length: EMBEDDING_DIMENSIONS }, () => 0.2),
              },
            ],
            usage: {
              prompt_tokens: 12,
              total_tokens: 12,
            },
          },
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    const embedding = await generateEmbedding("주인공 설정");

    expect(embedding).toHaveLength(EMBEDDING_DIMENSIONS);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const requestBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(requestBody.model).toBe("text-embedding-3-small");
    expect(requestBody.dimensions).toBe(1536);
    expect(requestBody.encoding_format).toBe("float");
    expect(requestBody.input).toEqual(["주인공 설정"]);
  });

  it("logs job metadata when embedding generation is tied to an analysis job", async () => {
    const fetchMock = vi.fn().mockResolvedValue(createEmbeddingResponse());
    vi.stubGlobal("fetch", fetchMock);
    const loggerInfoSpy = vi.spyOn(logger, "info");

    await generateEmbedding("주인공 설정", {
      jobId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      type: "extract_settings",
    });

    expect(loggerInfoSpy).toHaveBeenCalledWith(
      "embedding_client.generate_embeddings.completed",
      expect.objectContaining({
        jobId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        type: "extract_settings",
        model: "text-embedding-3-small",
      }),
    );
  });

  it("truncates oversized input before calling OpenAI", async () => {
    const fetchMock = vi.fn().mockResolvedValue(createEmbeddingResponse());
    vi.stubGlobal("fetch", fetchMock);

    await generateEmbedding("가".repeat(60_000));

    const requestBody = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(requestBody.input[0].length).toBe(8_000);
  });

  it("throws when OpenAI returns rate-limit status", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      createEmbeddingResponse({
        status: 429,
        body: {
          error: {
            message: "Rate limit exceeded",
          },
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(generateEmbedding("rate-limit test")).rejects.toThrow("OPENAI_RATE_LIMIT");
  });

  it("throws when OpenAI returns a non-rate-limit server error", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      createEmbeddingResponse({
        status: 500,
        body: {
          error: {
            message: "Internal server error",
          },
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(generateEmbedding("server-error test")).rejects.toThrow(
      "OPENAI_API_ERROR_500",
    );
  });

  it("preserves upstream 5xx classification when the error body is not json", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: () => {
        throw new Error("Unexpected token < in JSON at position 0");
      },
    } as unknown as Response);
    vi.stubGlobal("fetch", fetchMock);

    await expect(generateEmbedding("server-error text body")).rejects.toThrow(
      "OPENAI_API_ERROR_503",
    );
  });

  it("throws when batch size exceeds 100", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      generateEmbeddings(Array.from({ length: 101 }, (_, index) => `entry-${index}`)),
    ).rejects.toThrow("EMBEDDING_BATCH_LIMIT_EXCEEDED");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("throws when response index is outside input bounds", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      createEmbeddingResponse({
        body: {
          data: [
            {
              index: 1,
              embedding: Array.from({ length: EMBEDDING_DIMENSIONS }, () => 0.3),
            },
          ],
          usage: {
            prompt_tokens: 12,
            total_tokens: 12,
          },
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(generateEmbedding("index out of range")).rejects.toThrow(
      "OPENAI_EMBEDDING_INDEX_OUT_OF_RANGE",
    );
  });

  it("keeps timeout guard active while parsing response body", async () => {
    vi.useFakeTimers();
    try {
      const fetchMock = vi.fn().mockImplementation((_: unknown, options?: { signal?: AbortSignal }) =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: () =>
            new Promise<unknown>((_, reject) => {
              options?.signal?.addEventListener("abort", () => {
                reject(new DOMException("The operation was aborted.", "AbortError"));
              });
            }),
        } as unknown as Response),
      );
      vi.stubGlobal("fetch", fetchMock);

      const promise = generateEmbedding("body-timeout");
      const assertion = expect(promise).rejects.toThrow("OPENAI_TIMEOUT");
      await vi.advanceTimersByTimeAsync(15_001);
      await assertion;
    } finally {
      vi.useRealTimers();
    }
  });

  it("includes parse error detail for invalid JSON responses", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => {
        throw new Error("Unexpected token < in JSON at position 0");
      },
    } as unknown as Response);
    vi.stubGlobal("fetch", fetchMock);

    const promise = generateEmbedding("invalid json");
    await expect(promise).rejects.toThrow("OPENAI_RESPONSE_INVALID_JSON");
    await expect(promise).rejects.toThrow("Unexpected token < in JSON at position 0");
  });

  it("logs job metadata for invalid-json failures too", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => {
        throw new Error("Unexpected token < in JSON at position 0");
      },
    } as unknown as Response);
    vi.stubGlobal("fetch", fetchMock);
    const loggerWarnSpy = vi.spyOn(logger, "warn");

    await expect(
      generateEmbedding("invalid json", {
        jobId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        type: "extract_settings",
      }),
    ).rejects.toThrow("OPENAI_RESPONSE_INVALID_JSON");

    expect(loggerWarnSpy).toHaveBeenCalledWith(
      "embedding_client.generate_embeddings.failed",
      expect.objectContaining({
        jobId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        type: "extract_settings",
        model: "text-embedding-3-small",
      }),
      expect.any(Error),
    );
  });
});
