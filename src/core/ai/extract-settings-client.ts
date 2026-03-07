import { z } from "zod";
import type { AnalysisJobTokenUsage } from "@/core/types/analysis-job";
import type { CodexCategory } from "@/core/types/codex";
import { getServerEnvironment } from "@/core/config/env";
import { logger } from "@/core/utils/logger";

const OPENAI_RESPONSES_ENDPOINT = "https://api.openai.com/v1/responses";
const OPENAI_EXTRACT_SETTINGS_MODEL = "gpt-5-nano";
const OPENAI_EXTRACT_SETTINGS_TIMEOUT_MS = 20_000;

const responsesUsageSchema = z
  .object({
    input_tokens: z.number().int().nonnegative().optional(),
    input_tokens_details: z
      .object({
        cached_tokens: z.number().int().nonnegative().optional(),
      })
      .optional(),
    output_tokens: z.number().int().nonnegative().optional(),
    total_tokens: z.number().int().nonnegative().optional(),
  })
  .nullable()
  .optional();

const responsesApiBodySchema = z.object({
  status: z.string().optional(),
  model: z.string().trim().min(1).optional(),
  incomplete_details: z
    .object({
      reason: z.string().optional(),
    })
    .nullable()
    .optional(),
  output: z
    .array(
      z.object({
        type: z.string(),
        content: z
          .array(
            z.object({
              type: z.string(),
              text: z.string().optional(),
              refusal: z.string().optional(),
            }),
          )
          .optional(),
      }),
    )
    .optional(),
  usage: responsesUsageSchema,
});

const extractSettingsLlmDecisionSchema = z
  .object({
    decision: z.enum(["update_entry", "new_entry", "skip"]),
    matchedEntryId: z.string().uuid().nullable(),
    normalizedName: z.string().trim().min(1).max(100).nullable(),
    reasoning: z.string().trim().min(1).max(500),
  })
  .superRefine((value, ctx) => {
    if (value.decision === "update_entry" && value.matchedEntryId === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "기존 항목 갱신 결정에는 matchedEntryId가 필요합니다.",
      });
    }

    if (value.decision !== "update_entry" && value.matchedEntryId !== null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "신규 생성 또는 건너뛰기 결정에는 matchedEntryId가 없어야 합니다.",
      });
    }

    if (value.decision === "new_entry" && value.normalizedName === null) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "신규 항목 생성 결정에는 normalizedName이 필요합니다.",
      });
    }
  });

export interface ExtractSettingsLlmCandidateOption {
  id: string;
  category: CodexCategory;
  name: string;
  description: string | null;
  relevanceScore: number;
}

export interface ExtractSettingsLlmAssistInput {
  jobId: string;
  systemPrompt: string;
  userPrompt: string;
  promptCacheKey: string;
  narrowedCandidates: ExtractSettingsLlmCandidateOption[];
}

export interface ExtractSettingsLlmAssistResult {
  decision: "update_entry" | "new_entry" | "skip";
  matchedEntryId: string | null;
  normalizedName: string | null;
  reasoning: string;
  model: string;
  tokenUsage: AnalysisJobTokenUsage | null;
}

export type ExtractSettingsLlmAssistPort = (
  input: ExtractSettingsLlmAssistInput,
) => Promise<ExtractSettingsLlmAssistResult>;

export class ExtractSettingsLlmResponseInvalidError extends Error {
  code = "EXTRACT_SETTINGS_LLM_RESPONSE_INVALID" as const;
  category = "permanent" as const;
  retryable = false as const;

  constructor(message: string) {
    super(message);
    this.name = "ExtractSettingsLlmResponseInvalidError";
  }
}

export function isExtractSettingsLlmResponseInvalidError(error: unknown) {
  return error instanceof ExtractSettingsLlmResponseInvalidError;
}

export class ExtractSettingsLlmTerminalError extends Error {
  category: "transient" | "permanent";
  retryable: boolean;
  code: string;

  constructor(input: {
    code: string;
    message: string;
    category?: "transient" | "permanent";
    retryable?: boolean;
  }) {
    super(input.message);
    this.name = "ExtractSettingsLlmTerminalError";
    this.code = input.code;
    this.category = input.category ?? "permanent";
    this.retryable = input.retryable ?? false;
  }
}

function isAbortError(error: unknown) {
  return (
    (error instanceof Error && error.name === "AbortError") ||
    (typeof error === "object" &&
      error !== null &&
      "name" in error &&
      error.name === "AbortError")
  );
}

function toAnalysisJobTokenUsage(
  usage: z.infer<typeof responsesUsageSchema>,
): AnalysisJobTokenUsage | null {
  if (!usage) {
    return null;
  }

  return {
    promptTokens: usage.input_tokens,
    completionTokens: usage.output_tokens,
    cachedTokens: usage.input_tokens_details?.cached_tokens,
    totalTokens: usage.total_tokens,
  };
}

function extractOutputText(responseBody: z.infer<typeof responsesApiBodySchema>) {
  for (const outputItem of responseBody.output ?? []) {
    if (outputItem.type !== "message") {
      continue;
    }

    for (const contentPart of outputItem.content ?? []) {
      if (
        contentPart.type === "refusal" &&
        typeof contentPart.refusal === "string" &&
        contentPart.refusal.trim().length > 0
      ) {
        return {
          kind: "refusal" as const,
          message: contentPart.refusal,
        };
      }

      if (
        contentPart.type === "output_text" &&
        typeof contentPart.text === "string" &&
        contentPart.text.trim().length > 0
      ) {
        return {
          kind: "output_text" as const,
          text: contentPart.text,
        };
      }
    }
  }

  return {
    kind: "missing" as const,
  };
}

/**
 * Calls the OpenAI Responses API to classify one narrowed extract-settings candidate.
 */
export async function classifyExtractSettingsCandidateWithLlm(
  input: ExtractSettingsLlmAssistInput,
): Promise<ExtractSettingsLlmAssistResult> {
  const { OPENAI_API_KEY } = getServerEnvironment();
  const startedAtMs = Date.now();
  const abortController = new AbortController();
  const timeoutId = setTimeout(() => {
    abortController.abort();
  }, OPENAI_EXTRACT_SETTINGS_TIMEOUT_MS);

  let response: Response;
  let responseBody: unknown;
  let model = OPENAI_EXTRACT_SETTINGS_MODEL;
  let tokenUsage: AnalysisJobTokenUsage | null = null;

  try {
    try {
      try {
        response = await fetch(OPENAI_RESPONSES_ENDPOINT, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${OPENAI_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: OPENAI_EXTRACT_SETTINGS_MODEL,
            instructions: input.systemPrompt,
            input: input.userPrompt,
            prompt_cache_key: input.promptCacheKey,
            text: {
              format: {
                type: "json_schema",
                name: "extract_settings_decision",
                strict: true,
                schema: {
                  type: "object",
                  additionalProperties: false,
                  properties: {
                    decision: {
                      type: "string",
                      enum: ["update_entry", "new_entry", "skip"],
                    },
                    matchedEntryId: {
                      type: ["string", "null"],
                    },
                    normalizedName: {
                      type: ["string", "null"],
                    },
                    reasoning: {
                      type: "string",
                    },
                  },
                  required: [
                    "decision",
                    "matchedEntryId",
                    "normalizedName",
                    "reasoning",
                  ],
                },
              },
            },
            store: false,
          }),
          signal: abortController.signal,
        });
      } catch (error: unknown) {
        if (isAbortError(error)) {
          throw new Error("OPENAI_TIMEOUT");
        }

        throw new Error("OPENAI_REQUEST_FAILED");
      }

      if (!response.ok) {
        try {
          responseBody = await response.json();
        } catch (parseError: unknown) {
          if (isAbortError(parseError)) {
            throw new Error("OPENAI_TIMEOUT");
          }

          responseBody = null;
        }
      } else {
        try {
          responseBody = await response.json();
        } catch (parseError: unknown) {
          if (isAbortError(parseError)) {
            throw new Error("OPENAI_TIMEOUT");
          }

          const parseErrorMessage =
            parseError instanceof Error
              ? parseError.message
              : "unknown parse error";
          throw new Error(`OPENAI_RESPONSE_INVALID_JSON: ${parseErrorMessage}`);
        }
      }
    } finally {
      clearTimeout(timeoutId);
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
          : "OpenAI extract-settings request failed";

      if (response.status === 429) {
        throw new Error(`OPENAI_RATE_LIMIT: ${apiErrorMessage}`);
      }

      throw new Error(`OPENAI_API_ERROR_${response.status}: ${apiErrorMessage}`);
    }

    const parsedResponseBody = responsesApiBodySchema.safeParse(responseBody);
    if (!parsedResponseBody.success) {
      throw new ExtractSettingsLlmResponseInvalidError(
        "EXTRACT_SETTINGS_LLM_RESPONSE_INVALID",
      );
    }

    model = parsedResponseBody.data.model ?? OPENAI_EXTRACT_SETTINGS_MODEL;
    tokenUsage = toAnalysisJobTokenUsage(parsedResponseBody.data.usage);

    if (parsedResponseBody.data.status === "incomplete") {
      const incompleteReason =
        parsedResponseBody.data.incomplete_details?.reason ?? "unknown";
      throw new ExtractSettingsLlmTerminalError({
        code: "EXTRACT_SETTINGS_LLM_INCOMPLETE",
        message: `EXTRACT_SETTINGS_LLM_INCOMPLETE: ${incompleteReason}`,
      });
    }

    if (
      parsedResponseBody.data.status !== undefined &&
      parsedResponseBody.data.status !== "completed"
    ) {
      throw new ExtractSettingsLlmTerminalError({
        code: "EXTRACT_SETTINGS_LLM_FAILED",
        message: `EXTRACT_SETTINGS_LLM_FAILED: status=${parsedResponseBody.data.status}`,
      });
    }

    const outputContent = extractOutputText(parsedResponseBody.data);
    if (outputContent.kind === "refusal") {
      throw new ExtractSettingsLlmTerminalError({
        code: "EXTRACT_SETTINGS_LLM_REFUSED",
        message: `EXTRACT_SETTINGS_LLM_REFUSED: ${outputContent.message}`,
      });
    }

    if (outputContent.kind !== "output_text") {
      throw new ExtractSettingsLlmResponseInvalidError(
        "EXTRACT_SETTINGS_LLM_RESPONSE_INVALID",
      );
    }

    let parsedOutputJson: unknown;
    try {
      parsedOutputJson = JSON.parse(outputContent.text) as unknown;
    } catch {
      throw new ExtractSettingsLlmResponseInvalidError(
        "EXTRACT_SETTINGS_LLM_RESPONSE_INVALID",
      );
    }

    const parsedDecision =
      extractSettingsLlmDecisionSchema.safeParse(parsedOutputJson);
    if (!parsedDecision.success) {
      throw new ExtractSettingsLlmResponseInvalidError(
        "EXTRACT_SETTINGS_LLM_RESPONSE_INVALID",
      );
    }

    if (
      parsedDecision.data.matchedEntryId !== null &&
      !input.narrowedCandidates.some(
        (candidate) => candidate.id === parsedDecision.data.matchedEntryId,
      )
    ) {
      throw new ExtractSettingsLlmResponseInvalidError(
        "EXTRACT_SETTINGS_LLM_RESPONSE_INVALID",
      );
    }

    logger.info("extract_settings_client.classify.completed", {
      jobId: input.jobId,
      type: "extract_settings",
      model,
      tokenUsage,
      executionTimeMs: Date.now() - startedAtMs,
      candidateCount: input.narrowedCandidates.length,
    });

    return {
      ...parsedDecision.data,
      model,
      tokenUsage,
    };
  } catch (error: unknown) {
    logger.warn(
      "extract_settings_client.classify.failed",
      {
        jobId: input.jobId,
        type: "extract_settings",
        model,
        tokenUsage,
        executionTimeMs: Date.now() - startedAtMs,
        candidateCount: input.narrowedCandidates.length,
      },
      error,
    );
    throw error;
  }
}
