import { z } from "zod";
import { getServerEnvironment } from "@/core/config/env";
import { logger } from "@/core/utils/logger";

const OPENAI_CHAT_COMPLETIONS_ENDPOINT = "https://api.openai.com/v1/chat/completions";
const DEFAULT_LLM_TIMEOUT_MS = 30_000;

const llmChoiceSchema = z.object({
  index: z.number().int().nonnegative(),
  message: z.object({
    role: z.string(),
    content: z.union([
      z.string(),
      z.null(),
      z.array(
        z.object({
          type: z.string(),
          text: z.string().optional(),
        }),
      ),
    ]),
    refusal: z.string().nullable().optional(),
    annotations: z.array(z.unknown()).optional(),
  }),
  finish_reason: z.string().nullable(),
});

const llmResponseSchema = z.object({
  id: z.string(),
  object: z.string(),
  created: z.number().int(),
  model: z.string(),
  choices: z.array(llmChoiceSchema).min(1),
  usage: z
    .object({
      prompt_tokens: z.number().int().nonnegative(),
      completion_tokens: z.number().int().nonnegative(),
      total_tokens: z.number().int().nonnegative(),
      prompt_tokens_details: z
        .object({
          cached_tokens: z.number().int().nonnegative().optional(),
          audio_tokens: z.number().int().nonnegative().optional(),
        })
        .optional(),
      completion_tokens_details: z
        .object({
          reasoning_tokens: z.number().int().nonnegative().optional(),
          audio_tokens: z.number().int().nonnegative().optional(),
          accepted_prediction_tokens: z.number().int().nonnegative().optional(),
          rejected_prediction_tokens: z.number().int().nonnegative().optional(),
        })
        .optional(),
    })
    .optional(),
});

export type JsonSchemaResponseFormat = {
  type: "json_schema";
  jsonSchema: {
    name: string;
    strict?: boolean;
    schema: Record<string, unknown>;
  };
};

export type JsonObjectResponseFormat = {
  type: "json_object";
};

export type LlmCompletionOptions = {
  model: string;
  systemPrompt: string;
  userPrompt: string;
  responseFormat?: JsonSchemaResponseFormat | JsonObjectResponseFormat;
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
  metadata?: {
    jobId?: string;
    analysisType?: string;
  };
};

export type LlmCompletionResult = {
  content: string;
  tokenUsage: {
    promptTokens: number;
    completionTokens: number;
    cachedTokens?: number;
  };
  model: string;
  durationMs: number;
};

export class LlmClientError extends Error {
  code: string;
  status?: number;
  details?: Record<string, unknown>;

  constructor(
    code: string,
    message: string,
    options?: { status?: number; details?: Record<string, unknown> },
  ) {
    super(message);
    this.name = "LlmClientError";
    this.code = code;
    this.status = options?.status;
    this.details = options?.details;
  }
}

function toOpenAiResponseFormat(
  responseFormat: LlmCompletionOptions["responseFormat"],
): Record<string, unknown> | undefined {
  if (!responseFormat) {
    return undefined;
  }

  if (responseFormat.type === "json_object") {
    return { type: "json_object" };
  }

  return {
    type: "json_schema",
    json_schema: {
      name: responseFormat.jsonSchema.name,
      strict: responseFormat.jsonSchema.strict ?? true,
      schema: responseFormat.jsonSchema.schema,
    },
  };
}

function extractMessageContent(choice: z.infer<typeof llmChoiceSchema>): string {
  const { content } = choice.message;
  if (typeof content === "string") {
    return content;
  }

  if (Array.isArray(content)) {
    const text = content
      .filter((part) => part.type === "text" && typeof part.text === "string")
      .map((part) => part.text)
      .join("");

    if (text.length > 0) {
      return text;
    }
  }

  throw new LlmClientError(
    "LLM_RESPONSE_PARSE_FAILED",
    "LLM 응답에서 텍스트 콘텐츠를 찾지 못했습니다.",
    {
      details: {
        finishReason: choice.finish_reason,
        refusal: choice.message.refusal ?? null,
      },
    },
  );
}

function mapApiError(
  responseStatus: number,
  responseBody: unknown,
): LlmClientError {
  const apiErrorMessage =
    typeof responseBody === "object" &&
    responseBody !== null &&
    "error" in responseBody &&
    typeof responseBody.error === "object" &&
    responseBody.error !== null &&
    "message" in responseBody.error &&
    typeof responseBody.error.message === "string"
      ? responseBody.error.message
      : "LLM API 호출에 실패했습니다.";

  if (responseStatus === 429) {
    return new LlmClientError("LLM_RATE_LIMIT", apiErrorMessage, {
      status: responseStatus,
    });
  }

  if (responseStatus >= 400 && responseStatus < 500) {
    return new LlmClientError("LLM_API_CLIENT_ERROR", apiErrorMessage, {
      status: responseStatus,
    });
  }

  return new LlmClientError("LLM_API_ERROR", apiErrorMessage, {
    status: responseStatus,
  });
}

function isAbortError(error: unknown): boolean {
  return (
    (error instanceof Error && error.name === "AbortError") ||
    (typeof error === "object" &&
      error !== null &&
      "name" in error &&
      error.name === "AbortError")
  );
}

async function readErrorResponseBody(response: Response): Promise<unknown> {
  try {
    const rawBody = await response.text();
    if (rawBody.length === 0) {
      return null;
    }

    try {
      return JSON.parse(rawBody) as unknown;
    } catch {
      return rawBody;
    }
  } catch (error: unknown) {
    if (isAbortError(error)) {
      throw new LlmClientError("LLM_TIMEOUT", "LLM 응답 수신 중 시간이 초과되었습니다.");
    }

    return null;
  }
}

export async function completeLlm(
  options: LlmCompletionOptions,
): Promise<LlmCompletionResult> {
  const { OPENAI_API_KEY } = getServerEnvironment();
  const startedAtMs = Date.now();
  const abortController = new AbortController();
  const timeoutMs = options.timeoutMs ?? DEFAULT_LLM_TIMEOUT_MS;
  const timeoutId = setTimeout(() => {
    abortController.abort();
  }, timeoutMs);

  let response: Response;
  let responseBody: unknown;

  try {
    try {
      response = await fetch(OPENAI_CHAT_COMPLETIONS_ENDPOINT, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${OPENAI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: options.model,
          messages: [
            { role: "system", content: options.systemPrompt },
            { role: "user", content: options.userPrompt },
          ],
          ...(options.maxTokens !== undefined
            ? { max_completion_tokens: options.maxTokens }
            : {}),
          ...(options.temperature !== undefined
            ? { temperature: options.temperature }
            : {}),
          ...(options.responseFormat
            ? { response_format: toOpenAiResponseFormat(options.responseFormat) }
            : {}),
        }),
        signal: abortController.signal,
      });
    } catch (error: unknown) {
      if (isAbortError(error)) {
        throw new LlmClientError("LLM_TIMEOUT", "LLM 요청 시간이 초과되었습니다.");
      }

      throw new LlmClientError("LLM_REQUEST_FAILED", "LLM 요청 전송에 실패했습니다.");
    }

    if (!response.ok) {
      responseBody = await readErrorResponseBody(response);
      throw mapApiError(response.status, responseBody);
    }

    try {
      responseBody = await response.json();
    } catch (error: unknown) {
      if (isAbortError(error)) {
        throw new LlmClientError("LLM_TIMEOUT", "LLM 응답 수신 중 시간이 초과되었습니다.");
      }

      throw new LlmClientError(
        "LLM_RESPONSE_INVALID_JSON",
        "LLM 응답 JSON 파싱에 실패했습니다.",
        {
          details: {
            cause: error instanceof Error ? error.message : "unknown",
          },
        },
      );
    }
  } finally {
    clearTimeout(timeoutId);
  }

  const parsedResponse = llmResponseSchema.safeParse(responseBody);
  if (!parsedResponse.success) {
    throw new LlmClientError(
      "LLM_RESPONSE_PARSE_FAILED",
      "LLM 응답 스키마 파싱에 실패했습니다.",
    );
  }

  const primaryChoice = parsedResponse.data.choices[0];
  if (!primaryChoice) {
    throw new LlmClientError(
      "LLM_RESPONSE_PARSE_FAILED",
      "LLM 응답 choices가 비어 있습니다.",
    );
  }

  const content = extractMessageContent(primaryChoice);
  const durationMs = Date.now() - startedAtMs;

  logger.info("llm_client.complete.completed", {
    jobId: options.metadata?.jobId ?? null,
    analysisType: options.metadata?.analysisType ?? null,
    model: parsedResponse.data.model,
    promptTokens: parsedResponse.data.usage?.prompt_tokens ?? null,
    completionTokens: parsedResponse.data.usage?.completion_tokens ?? null,
    cachedTokens: parsedResponse.data.usage?.prompt_tokens_details?.cached_tokens ?? null,
    durationMs,
  });

  return {
    content,
    tokenUsage: {
      promptTokens: parsedResponse.data.usage?.prompt_tokens ?? 0,
      completionTokens: parsedResponse.data.usage?.completion_tokens ?? 0,
      ...(parsedResponse.data.usage?.prompt_tokens_details?.cached_tokens !== undefined
        ? {
            cachedTokens: parsedResponse.data.usage.prompt_tokens_details.cached_tokens,
          }
        : {}),
    },
    model: parsedResponse.data.model,
    durationMs,
  };
}
