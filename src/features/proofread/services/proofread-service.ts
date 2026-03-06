import { createHash } from "node:crypto";
import { usersRepository as defaultUsersRepository } from "@/core/db/users-repository";
import { PLAN_LIMITS } from "@/core/config/plan-limits";
import { completeLlm, LlmClientError } from "@/core/ai/llm-client";
import type { AuthenticatedUser, ServerSupabaseClient } from "@/core/auth/auth-session";
import type { ActionResult } from "@/core/types/api-error";
import type { AnalysisJob } from "@/core/types/analysis-job";
import { proofreadResultSchema, type ProofreadResult } from "@/core/types/proofread";
import { logger } from "@/core/utils/logger";
import { MAX_PROOFREAD_CONTENT_TEXT_LENGTH } from "@/features/proofread/types";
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
const TRANSIENT_LLM_ERROR_CODES = new Set(["LLM_TIMEOUT", "LLM_RATE_LIMIT", "LLM_API_ERROR"]);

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

function validateProofreadResult(
  result: ProofreadResult,
  paragraphs: string[],
): string | null {
  for (const correction of result.corrections) {
    const paragraph = paragraphs[correction.location.paragraphIndex];
    if (paragraph === undefined) {
      return "교정 결과에 존재하지 않는 문단 좌표가 포함되어 있습니다.";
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
  }

  return null;
}

function buildInputHash(contentText: string): string {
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
  episode: { workId: string; id: string; contentText: string },
  context: ProofreadServiceContext,
): Promise<void> {
  const repository = getProofreadRepository(context);
  const llmClient = getLlmClient(context);
  const paragraphs = splitParagraphs(episode.contentText);

  let attempt = 0;
  while (attempt <= job.maxRetries) {
    try {
      await repository.updateJobStatus(context.supabaseClient, job.id, {
        status: "running",
        retryCount: attempt,
      });

      const llmResult = await llmClient.completeLlm({
        model: DEFAULT_PROOFREAD_MODEL,
        systemPrompt: buildProofreadSystemPrompt(),
        userPrompt: buildProofreadUserPrompt({
          workId: episode.workId,
          episodeId: episode.id,
          paragraphs,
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
      const validationErrorMessage = validateProofreadResult(parsedResult, paragraphs);
      if (validationErrorMessage !== null) {
        throw new LlmClientError("ANALYSIS_RESULT_INVALID", validationErrorMessage);
      }

      await repository.updateJobStatus(context.supabaseClient, job.id, {
        status: "completed",
        result: parsedResult,
        tokenUsage: {
          prompt_tokens: llmResult.tokenUsage.promptTokens,
          completion_tokens: llmResult.tokenUsage.completionTokens,
          ...(llmResult.tokenUsage.cachedTokens !== undefined
            ? { cached_tokens: llmResult.tokenUsage.cachedTokens }
            : {}),
        },
        model: llmResult.model,
        retryCount: attempt,
      });
      return;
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
      return;
    }
  }
}

export async function requestProofreadForEpisode(
  input: { workId: string; episodeId: string },
  context: ProofreadServiceContext,
): Promise<ActionResult<{ jobId: string }>> {
  const usersRepository = getUsersRepository(context);
  const repository = getProofreadRepository(context);

  try {
    const plan = (await usersRepository.getUserPlanById(
      context.supabaseClient,
      context.user.id,
    )) ?? "free";
    const limits = PLAN_LIMITS[plan];
    const monthRange = getMonthRange(new Date());
    const activeJobs = await repository.countRunningJobs(
      context.supabaseClient,
      context.user.id,
    );
    if (activeJobs >= MAX_CONCURRENT_PROOFREAD_JOBS) {
      return {
        success: false,
        error: {
          code: "CONCURRENT_LIMIT_EXCEEDED",
          message: "동시에 실행할 수 있는 교정 작업은 최대 2개입니다.",
          details: {
            limit: MAX_CONCURRENT_PROOFREAD_JOBS,
            current: activeJobs,
          },
        },
      };
    }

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

    const job = await repository.createProofreadJob(context.supabaseClient, {
      workId: input.workId,
      userId: context.user.id,
      episodeId: input.episodeId,
      inputParams: {
        paragraphCount: splitParagraphs(episode.contentText).length,
      },
      inputHash: buildInputHash(episode.contentText),
    });

    await executeProofreadPipeline(
      job,
      { workId: input.workId, id: input.episodeId, contentText: episode.contentText },
      context,
    );

    return {
      success: true,
      data: { jobId: job.id },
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
