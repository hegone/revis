import { createHash } from "node:crypto";
import { usersRepository as defaultUsersRepository } from "@/core/db/users-repository";
import { PLAN_LIMITS } from "@/core/config/plan-limits";
import { completeLlm, LlmClientError } from "@/core/ai/llm-client";
import type { AuthenticatedUser, ServerSupabaseClient } from "@/core/auth/auth-session";
import type { ActionResult } from "@/core/types/api-error";
import type { AnalysisJob } from "@/core/types/analysis-job";
import { proofreadResultSchema, type ProofreadResult } from "@/core/types/proofread";
import { logger } from "@/core/utils/logger";
import {
  MAX_PROOFREAD_CHUNK_TEXT_LENGTH,
  MAX_PROOFREAD_CONTENT_TEXT_LENGTH,
  PROOFREAD_PERFORMANCE_WARNING_TEXT_LENGTH,
  type ProofreadRequestWarning,
} from "@/features/proofread/types";
import {
  proofreadRepository as defaultProofreadRepository,
  type ProofreadRepository,
} from "@/features/proofread/data/proofread-repository";
import {
  PROOFREAD_RESULT_JSON_SCHEMA,
  buildProofreadSystemPrompt,
  buildProofreadUserPrompt,
} from "@/features/proofread/services/proofread-prompts";

const MAX_CONCURRENT_PROOFREAD_JOBS = 2;
const DEFAULT_PROOFREAD_MODEL = "gpt-5-nano";
const TRANSIENT_LLM_ERROR_CODES = new Set([
  "LLM_TIMEOUT",
  "LLM_RATE_LIMIT",
  "LLM_API_ERROR",
  "LLM_REQUEST_FAILED",
]);

type UsersRepository = typeof defaultUsersRepository;
type LlmClient = {
  completeLlm: typeof completeLlm;
};

export interface ProofreadServiceContext {
  supabaseClient: ServerSupabaseClient;
  user: AuthenticatedUser;
  usersRepository?: UsersRepository;
  proofreadRepository?: ProofreadRepository;
  llmClient?: LlmClient;
}

export interface ProofreadJobResult extends AnalysisJob {
  type: "proofread";
  result: ProofreadResult | null;
}

type IndexedParagraph = {
  paragraphIndex: number;
  text: string;
  startOffset: number;
};

type ProofreadChunk = {
  paragraphs: IndexedParagraph[];
};

function createUnexpectedError() {
  return {
    code: "UNEXPECTED_ERROR",
    message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
  } as const;
}

function getMonthRange(referenceDate: Date): { start: string; end: string } {
  const start = new Date(
    Date.UTC(referenceDate.getUTCFullYear(), referenceDate.getUTCMonth(), 1),
  );
  const end = new Date(
    Date.UTC(referenceDate.getUTCFullYear(), referenceDate.getUTCMonth() + 1, 1),
  );

  return {
    start: start.toISOString(),
    end: end.toISOString(),
  };
}

function splitParagraphs(contentText: string): string[] {
  return contentText.split("\n");
}

function indexParagraphs(contentText: string): IndexedParagraph[] {
  return splitParagraphs(contentText).map((text, paragraphIndex) => ({
    paragraphIndex,
    text,
    startOffset: 0,
  }));
}

function splitOversizedParagraph(paragraph: IndexedParagraph): IndexedParagraph[] {
  if (paragraph.text.length <= MAX_PROOFREAD_CHUNK_TEXT_LENGTH) {
    return [paragraph];
  }

  const segments: IndexedParagraph[] = [];
  for (
    let startOffset = 0;
    startOffset < paragraph.text.length;
    startOffset += MAX_PROOFREAD_CHUNK_TEXT_LENGTH
  ) {
    segments.push({
      paragraphIndex: paragraph.paragraphIndex,
      startOffset,
      text: paragraph.text.slice(startOffset, startOffset + MAX_PROOFREAD_CHUNK_TEXT_LENGTH),
    });
  }

  return segments;
}

function buildProofreadChunks(paragraphs: IndexedParagraph[]): ProofreadChunk[] {
  const chunkableParagraphs = paragraphs.flatMap(splitOversizedParagraph);
  const chunks: ProofreadChunk[] = [];
  let currentParagraphs: IndexedParagraph[] = [];
  let currentCharLength = 0;

  for (const paragraph of chunkableParagraphs) {
    const addedLength = paragraph.text.length + (currentParagraphs.length === 0 ? 0 : 1);
    if (
      currentParagraphs.length > 0 &&
      currentCharLength + addedLength > MAX_PROOFREAD_CHUNK_TEXT_LENGTH
    ) {
      chunks.push({ paragraphs: currentParagraphs });
      currentParagraphs = [];
      currentCharLength = 0;
    }

    currentParagraphs.push(paragraph);
    currentCharLength += paragraph.text.length + (currentParagraphs.length === 1 ? 0 : 1);
  }

  if (currentParagraphs.length > 0) {
    chunks.push({ paragraphs: currentParagraphs });
  }

  return chunks;
}

function createProofreadWarnings(
  contentLength: number,
  chunkCount: number,
): ProofreadRequestWarning[] {
  if (contentLength <= PROOFREAD_PERFORMANCE_WARNING_TEXT_LENGTH) {
    return [];
  }

  return [
    {
      code: "LARGE_EPISODE_PERFORMANCE_WARNING",
      message:
        chunkCount > 1
          ? "본문이 30,000자를 넘어 여러 청크로 나누어 교정합니다. 완료까지 시간이 더 걸릴 수 있습니다."
          : "본문이 30,000자를 넘어 교정 성능이 저하될 수 있습니다.",
    },
  ];
}

function mergeProofreadResults(results: ProofreadResult[]): ProofreadResult {
  const corrections = results.flatMap((result) => result.corrections);
  const skipped = results.flatMap((result) => result.skipped);

  return {
    corrections,
    skipped,
    stats: {
      totalErrors: corrections.filter((correction) => correction.severity === "error").length,
      totalSuggestions: corrections.filter((correction) => correction.severity !== "error").length,
      totalSkipped: skipped.length,
    },
  };
}

function addChunkIdPrefix(result: ProofreadResult, chunkIndex: number): ProofreadResult {
  return {
    corrections: result.corrections.map((correction) => ({
      ...correction,
      id: `chunk-${chunkIndex}-${correction.id}`,
    })),
    skipped: result.skipped,
    stats: result.stats,
  };
}

function aggregateTokenUsage(
  usageItems: Array<{
    promptTokens: number;
    completionTokens: number;
    cachedTokens?: number;
  }>,
): {
  prompt_tokens: number;
  completion_tokens: number;
  cached_tokens?: number;
} {
  const aggregated = usageItems.reduce<{
    promptTokens: number;
    completionTokens: number;
    cachedTokens: number;
  }>(
    (accumulator, usage) => ({
      promptTokens: accumulator.promptTokens + usage.promptTokens,
      completionTokens: accumulator.completionTokens + usage.completionTokens,
      cachedTokens: accumulator.cachedTokens + (usage.cachedTokens ?? 0),
    }),
    {
      promptTokens: 0,
      completionTokens: 0,
      cachedTokens: 0,
    },
  );

  return {
    prompt_tokens: aggregated.promptTokens,
    completion_tokens: aggregated.completionTokens,
    ...(aggregated.cachedTokens > 0 ? { cached_tokens: aggregated.cachedTokens } : {}),
  };
}

function validateProofreadResult(
  result: ProofreadResult,
  paragraphs: string[],
  chunkParagraphs: IndexedParagraph[],
): string | null {
  const chunkParagraphMap = new Map(
    chunkParagraphs.map((paragraph) => [paragraph.paragraphIndex, paragraph] as const),
  );

  for (const correction of result.corrections) {
    const paragraph = paragraphs[correction.location.paragraphIndex];
    if (paragraph === undefined) {
      return "교정 결과에 존재하지 않는 문단 좌표가 포함되어 있습니다.";
    }

    const chunkParagraph = chunkParagraphMap.get(correction.location.paragraphIndex);
    if (chunkParagraph === undefined) {
      return "교정 결과에 현재 청크에 없는 문단 좌표가 포함되어 있습니다.";
    }

    if (
      correction.location.startOffset > paragraph.length ||
      correction.location.endOffset > paragraph.length
    ) {
      return "교정 결과의 좌표가 문단 범위를 벗어났습니다.";
    }

    const segmentEndOffset = chunkParagraph.startOffset + chunkParagraph.text.length;
    if (
      correction.location.startOffset < chunkParagraph.startOffset ||
      correction.location.endOffset > segmentEndOffset
    ) {
      return "교정 결과의 좌표가 현재 세그먼트 범위를 벗어났습니다.";
    }

    const matchedOriginal = paragraph.slice(
      correction.location.startOffset,
      correction.location.endOffset,
    );
    if (matchedOriginal !== correction.original) {
      return "교정 결과의 원문과 좌표가 실제 문단 텍스트와 일치하지 않습니다.";
    }
  }

  for (const skippedItem of result.skipped) {
    if (paragraphs[skippedItem.paragraphIndex] === undefined) {
      return "건너뜀 결과에 존재하지 않는 문단 좌표가 포함되어 있습니다.";
    }

    if (!chunkParagraphMap.has(skippedItem.paragraphIndex)) {
      return "건너뜀 결과에 현재 청크에 없는 문단 좌표가 포함되어 있습니다.";
    }
  }

  return null;
}

function toActionError(error: {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}): ActionResult<never> {
  return {
    success: false,
    error: {
      code: error.code,
      message: error.message,
      ...(error.details ? { details: error.details } : {}),
    },
  };
}

export function buildProofreadInputHash(contentText: string): string {
  return createHash("sha256").update(contentText, "utf8").digest("hex");
}

function getUsersRepository(context: ProofreadServiceContext): UsersRepository {
  return context.usersRepository ?? defaultUsersRepository;
}

function getProofreadRepository(context: ProofreadServiceContext): ProofreadRepository {
  return context.proofreadRepository ?? defaultProofreadRepository;
}

function getLlmClient(context: ProofreadServiceContext): LlmClient {
  return context.llmClient ?? { completeLlm };
}

function normalizeProofreadJob(job: AnalysisJob): ProofreadJobResult | null {
  if (job.type !== "proofread") {
    return null;
  }

  if (job.result === null) {
    return {
      ...job,
      type: "proofread",
      result: null,
    };
  }

  const parsedResult = proofreadResultSchema.safeParse(job.result);
  if (!parsedResult.success) {
    return null;
  }

  return {
    ...job,
    type: "proofread",
    result: parsedResult.data,
  };
}

async function executeProofreadPipeline(
  job: AnalysisJob,
  episode: {
    workId: string;
    id: string;
    paragraphs: IndexedParagraph[];
    chunks: ProofreadChunk[];
  },
  context: ProofreadServiceContext,
): Promise<
  | { success: true }
  | { success: false; error: { code: string; message: string; details?: Record<string, unknown> } }
> {
  const repository = getProofreadRepository(context);
  const llmClient = getLlmClient(context);
  const paragraphTexts = episode.paragraphs.map((paragraph) => paragraph.text);

  let attempt = 0;
  while (attempt <= job.maxRetries) {
    try {
      await repository.updateJobStatus(context.supabaseClient, job.id, {
        status: "running",
        retryCount: attempt,
      });

      const chunkResults: ProofreadResult[] = [];
      const tokenUsageItems: Array<{
        promptTokens: number;
        completionTokens: number;
        cachedTokens?: number;
      }> = [];

      for (const [chunkIndex, chunk] of episode.chunks.entries()) {
        const llmResult = await llmClient.completeLlm({
          model: DEFAULT_PROOFREAD_MODEL,
          systemPrompt: buildProofreadSystemPrompt(),
          userPrompt: buildProofreadUserPrompt({
            workId: episode.workId,
            episodeId: episode.id,
            paragraphs: chunk.paragraphs,
          }),
          metadata: {
            jobId: job.id,
            analysisType: "proofread",
          },
          responseFormat: {
            type: "json_schema",
            jsonSchema: PROOFREAD_RESULT_JSON_SCHEMA,
          },
          temperature: 0.1,
          maxTokens: 4_000,
          timeoutMs: 15_000,
        });

        const parsedContent = JSON.parse(llmResult.content) as unknown;
        const parsedResult = proofreadResultSchema.parse(parsedContent);
        const validationErrorMessage = validateProofreadResult(
          parsedResult,
          paragraphTexts,
          chunk.paragraphs,
        );
        if (validationErrorMessage !== null) {
          throw new LlmClientError("ANALYSIS_RESULT_INVALID", validationErrorMessage);
        }

        chunkResults.push(addChunkIdPrefix(parsedResult, chunkIndex));
        tokenUsageItems.push(llmResult.tokenUsage);
      }

      const mergedResult = mergeProofreadResults(chunkResults);

      await repository.updateJobStatus(context.supabaseClient, job.id, {
        status: "completed",
        result: mergedResult,
        tokenUsage: aggregateTokenUsage(tokenUsageItems),
        model: DEFAULT_PROOFREAD_MODEL,
        retryCount: attempt,
      });
      return { success: true };
    } catch (error: unknown) {
      const llmError =
        error instanceof LlmClientError
          ? error
          : new LlmClientError("ANALYSIS_FAILED", "교정 분석에 실패했습니다.");
      const canRetry =
        TRANSIENT_LLM_ERROR_CODES.has(llmError.code) && attempt < job.maxRetries;

      if (canRetry) {
        attempt += 1;
        continue;
      }

      await repository.updateJobStatus(context.supabaseClient, job.id, {
        status: "failed",
        error: {
          code: llmError.code,
          message: llmError.message,
          ...(llmError.details ? { details: llmError.details } : {}),
        },
        model: DEFAULT_PROOFREAD_MODEL,
        retryCount: attempt,
      });
      return {
        success: false,
        error: {
          code: llmError.code,
          message: llmError.message,
          ...(llmError.details ? { details: llmError.details } : {}),
        },
      };
    }
  }

  return {
    success: false,
    error: {
      code: "ANALYSIS_FAILED",
      message: "교정 분석에 실패했습니다.",
    },
  };
}

export async function requestProofreadForEpisode(
  input: { workId: string; episodeId: string },
  context: ProofreadServiceContext,
): Promise<
  ActionResult<{ jobId: string; warnings: ProofreadRequestWarning[]; chunkCount: number }>
> {
  const usersRepository = getUsersRepository(context);
  const repository = getProofreadRepository(context);

  try {
    const plan = (await usersRepository.getUserPlanById(
      context.supabaseClient,
      context.user.id,
    )) ?? "free";
    const limits = PLAN_LIMITS[plan];
    const monthRange = getMonthRange(new Date());
    if (
      limits.maxProofreadJobsPerMonth !== null &&
      limits.maxProofreadJobsPerMonth !== Infinity
    ) {
      const monthlyUsage = await repository.countMonthlyProofreadJobs(
        context.supabaseClient,
        context.user.id,
        monthRange,
      );
      if (monthlyUsage >= limits.maxProofreadJobsPerMonth) {
        return {
          success: false,
          error: {
            code: "PLAN_LIMIT_EXCEEDED",
            message: `${limits.label} 플랜은 월 ${limits.maxProofreadJobsPerMonth}회까지만 교정을 실행할 수 있습니다.`,
            details: {
              current: monthlyUsage,
              limit: limits.maxProofreadJobsPerMonth,
              plan,
            },
          },
        };
      }
    }

    const episode = await repository.getEpisodeForProofread(context.supabaseClient, input);
    if (!episode) {
      return {
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "회차를 찾을 수 없습니다.",
        },
      };
    }

    if (episode.contentText === null || episode.contentText.trim().length === 0) {
      return {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "본문이 비어 있어 교정을 시작할 수 없습니다.",
        },
      };
    }

    if (episode.contentText.length > MAX_PROOFREAD_CONTENT_TEXT_LENGTH) {
      return {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: `본문은 ${MAX_PROOFREAD_CONTENT_TEXT_LENGTH.toLocaleString()}자를 초과할 수 없습니다.`,
        },
      };
    }

    const indexedParagraphs = indexParagraphs(episode.contentText);
    const chunks = buildProofreadChunks(indexedParagraphs);
    const warnings = createProofreadWarnings(episode.contentText.length, chunks.length);

    const createJobResult = await repository.createProofreadJob(context.supabaseClient, {
      workId: input.workId,
      userId: context.user.id,
      episodeId: input.episodeId,
      inputParams: {
        paragraphCount: indexedParagraphs.length,
        contentLength: episode.contentText.length,
        chunkCount: chunks.length,
        warningCodes: warnings.map((warning) => warning.code),
      },
      inputHash: buildProofreadInputHash(episode.contentText),
    });

    if (createJobResult.outcome === "concurrent_limit_exceeded") {
      return {
        success: false,
        error: {
          code: "CONCURRENT_LIMIT_EXCEEDED",
          message: "동시에 실행할 수 있는 교정 작업은 최대 2개입니다.",
          details: {
            limit: MAX_CONCURRENT_PROOFREAD_JOBS,
          },
        },
      };
    }

    const job = createJobResult.job;

    const pipelineResult = await executeProofreadPipeline(
      job,
      {
        workId: input.workId,
        id: input.episodeId,
        paragraphs: indexedParagraphs,
        chunks,
      },
      context,
    );

    if (!pipelineResult.success) {
      return toActionError(pipelineResult.error);
    }

    return {
      success: true,
      data: {
        jobId: job.id,
        warnings,
        chunkCount: chunks.length,
      },
    };
  } catch (error: unknown) {
    logger.error(
      "proofread_service.request.failed",
      { userId: context.user.id, workId: input.workId, episodeId: input.episodeId },
      error,
    );
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

export async function getProofreadJobForUser(
  input: { jobId: string },
  context: ProofreadServiceContext,
): Promise<ActionResult<{ job: ProofreadJobResult }>> {
  const repository = getProofreadRepository(context);

  try {
    const job = await repository.getProofreadJob(context.supabaseClient, input.jobId);
    if (!job || job.userId !== context.user.id) {
      return {
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "교정 작업을 찾을 수 없습니다.",
        },
      };
    }

    const normalizedJob = normalizeProofreadJob(job);
    if (!normalizedJob) {
      return {
        success: false,
        error: createUnexpectedError(),
      };
    }

    return {
      success: true,
      data: {
        job: normalizedJob,
      },
    };
  } catch (error: unknown) {
    logger.error(
      "proofread_service.get_job.failed",
      { userId: context.user.id, jobId: input.jobId },
      error,
    );
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}
