import { z } from "zod";
import { getServerEnvironment } from "@/core/config/env";
import { logger } from "@/core/utils/logger";

const OPENAI_EMBEDDING_ENDPOINT = "https://api.openai.com/v1/embeddings";
const OPENAI_EMBEDDING_MODEL = "text-embedding-3-small";
const OPENAI_EMBEDDING_DIMENSIONS = 1536;
const OPENAI_EMBEDDING_TIMEOUT_MS = 15_000;
const MAX_EMBEDDING_BATCH_SIZE = 100;

/**
 * OpenAI 임베딩 API의 토큰 제한(8,191)을 문자 단위로 보수적으로 근사한 상한.
 */
const MAX_EMBEDDING_INPUT_CHARACTERS = 24_000;

const embeddingResponseSchema = z.object({
  data: z
    .array(
      z.object({
        index: z.number().int().nonnegative(),
        embedding: z.array(z.number()),
      }),
    )
    .min(1),
  usage: z
    .object({
      prompt_tokens: z.number().int().nonnegative().optional(),
      total_tokens: z.number().int().nonnegative().optional(),
    })
    .optional(),
});

function truncateForEmbeddingInput(text: string): string {
  if (text.length <= MAX_EMBEDDING_INPUT_CHARACTERS) {
    return text;
  }
  return text.slice(0, MAX_EMBEDDING_INPUT_CHARACTERS);
}

/**
 * Generates one embedding vector with OpenAI `text-embedding-3-small`.
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  const embeddings = await generateEmbeddings([text]);
  return embeddings[0];
}

/**
 * Generates embedding vectors for one batch of texts.
 */
export async function generateEmbeddings(texts: string[]): Promise<number[][]> {
  if (texts.length === 0) {
    throw new Error("EMBEDDING_INPUT_EMPTY");
  }

  if (texts.length > MAX_EMBEDDING_BATCH_SIZE) {
    throw new Error("EMBEDDING_BATCH_LIMIT_EXCEEDED");
  }

  const preparedTexts = texts.map((text) => {
    const normalizedText = text.trim();
    if (normalizedText.length === 0) {
      throw new Error("EMBEDDING_TEXT_EMPTY");
    }
    return truncateForEmbeddingInput(normalizedText);
  });

  const { OPENAI_API_KEY } = getServerEnvironment();
  const startedAtMs = Date.now();
  const abortController = new AbortController();
  const timeoutId = setTimeout(() => {
    abortController.abort();
  }, OPENAI_EMBEDDING_TIMEOUT_MS);

  let response: Response;

  try {
    response = await fetch(OPENAI_EMBEDDING_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: OPENAI_EMBEDDING_MODEL,
        dimensions: OPENAI_EMBEDDING_DIMENSIONS,
        input: preparedTexts,
        encoding_format: "float",
      }),
      signal: abortController.signal,
    });
  } catch (error: unknown) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new Error("OPENAI_TIMEOUT");
    }
    throw new Error("OPENAI_REQUEST_FAILED");
  } finally {
    clearTimeout(timeoutId);
  }

  let responseBody: unknown;
  try {
    responseBody = await response.json();
  } catch {
    throw new Error("OPENAI_RESPONSE_INVALID_JSON");
  }

  if (!response.ok) {
    const apiErrorMessage =
      typeof responseBody === "object" &&
      responseBody !== null &&
      "error" in responseBody &&
      typeof responseBody.error === "object" &&
      responseBody.error !== null &&
      "message" in responseBody.error &&
      typeof responseBody.error.message === "string"
        ? responseBody.error.message
        : "OpenAI embedding request failed";

    if (response.status === 429) {
      throw new Error(`OPENAI_RATE_LIMIT: ${apiErrorMessage}`);
    }

    throw new Error(`OPENAI_API_ERROR_${response.status}: ${apiErrorMessage}`);
  }

  const parsedResponse = embeddingResponseSchema.safeParse(responseBody);
  if (!parsedResponse.success) {
    throw new Error("OPENAI_RESPONSE_PARSE_FAILED");
  }

  const orderedEmbeddings = Array.from({ length: preparedTexts.length }, () => null as number[] | null);
  for (const embeddingData of parsedResponse.data.data) {
    if (embeddingData.index < 0 || embeddingData.index >= preparedTexts.length) {
      throw new Error("OPENAI_EMBEDDING_INDEX_OUT_OF_RANGE");
    }

    if (orderedEmbeddings[embeddingData.index] !== null) {
      throw new Error("OPENAI_EMBEDDING_INDEX_DUPLICATE");
    }

    if (embeddingData.embedding.length !== OPENAI_EMBEDDING_DIMENSIONS) {
      throw new Error("OPENAI_EMBEDDING_DIMENSION_MISMATCH");
    }
    orderedEmbeddings[embeddingData.index] = embeddingData.embedding;
  }

  if (orderedEmbeddings.some((embeddingValue) => embeddingValue === null)) {
    throw new Error("OPENAI_EMBEDDING_RESPONSE_INCOMPLETE");
  }

  logger.info("embedding_client.generate_embeddings.completed", {
    model: OPENAI_EMBEDDING_MODEL,
    inputCount: preparedTexts.length,
    promptTokens: parsedResponse.data.usage?.prompt_tokens ?? null,
    totalTokens: parsedResponse.data.usage?.total_tokens ?? null,
    durationMs: Date.now() - startedAtMs,
  });

  return orderedEmbeddings as number[][];
}
