import type {
  AuthenticatedUser,
  ServerSupabaseClient,
} from "@/core/auth/auth-session";
import type { ActionResult } from "@/core/types/api-error";
import {
  ANALYSIS_JOB_ACTIVE_LIMIT,
  ANALYSIS_JOB_TIMEOUT_SECONDS,
  type AnalysisJob,
  type AnalysisJobError,
  type AnalysisJobFailureCategory,
  type AnalysisWorkerRequest,
  type EnqueueAnalysisJobInput,
} from "@/core/types/analysis-job";
import { logger } from "@/core/utils/logger";
import { RepositoryError } from "@/core/db/repository-error";
import {
  analysisJobsRepository as defaultAnalysisJobsRepository,
  type AnalysisJobsRepository,
} from "@/features/analysis/data/analysis-jobs-repository";
import {
  dispatchAnalysisJob as defaultDispatchAnalysisJob,
  defaultAnalysisJobRunners,
  hasAnalysisJobRunner,
  type AnalysisJobDispatchResult,
  type AnalysisJobRunnerRegistry,
} from "@/features/analysis/services/analysis-job-dispatch";
import {
  createActiveAnalysisJobLimitExceededError,
  createAnalysisJobNotFoundError,
  createUnsupportedAnalysisJobTypeError,
  createUnexpectedError,
  mapAnalysisJobRepositoryErrorToApiError,
} from "@/features/analysis/services/analysis-job-errors";

const TRANSIENT_ERROR_CODES = new Set([
  "JOB_TIMEOUT",
  "OPENAI_TIMEOUT",
  "OPENAI_REQUEST_FAILED",
  "OPENAI_RATE_LIMIT",
  "OPENAI_API_ERROR_408",
  "OPENAI_API_ERROR_500",
  "OPENAI_API_ERROR_502",
  "OPENAI_API_ERROR_503",
  "OPENAI_API_ERROR_504",
]);

export interface AnalysisJobServiceContext {
  supabaseClient: ServerSupabaseClient;
  user: AuthenticatedUser;
  analysisJobsRepository?: AnalysisJobsRepository;
  handlers?: AnalysisJobRunnerRegistry;
}

export interface AnalysisWorkerServiceContext {
  supabaseClient: ServerSupabaseClient;
  analysisJobsRepository?: AnalysisJobsRepository;
  dispatchAnalysisJob?: (
    job: AnalysisJob,
    handlers?: AnalysisJobRunnerRegistry,
  ) => Promise<AnalysisJobDispatchResult>;
  handlers?: AnalysisJobRunnerRegistry;
}

function getAnalysisJobsRepository(
  context:
    | AnalysisJobServiceContext
    | AnalysisWorkerServiceContext,
) {
  return context.analysisJobsRepository ?? defaultAnalysisJobsRepository;
}

async function failReservedAnalysisJobSafely(
  analysisJobsRepository: AnalysisJobsRepository,
  context: AnalysisWorkerServiceContext,
  input: {
    job: AnalysisJob;
    error: AnalysisJobError;
    retryable: boolean;
  },
): Promise<
  | {
      success: true;
      job: AnalysisJob | null;
    }
  | {
      success: false;
    }
> {
  try {
    return {
      success: true,
      job: await analysisJobsRepository.failReservedAnalysisJob(
        context.supabaseClient,
        {
          jobId: input.job.id,
          startedAt: input.job.startedAt ?? input.job.createdAt,
          error: input.error,
          retryable: input.retryable,
        },
      ),
    };
  } catch (error: unknown) {
    logger.error(
      "analysis_job_service.worker.fail_transition_failed",
      { jobId: input.job.id, type: input.job.type, code: input.error.code },
      error,
    );
    return {
      success: false,
    };
  }
}

async function releaseUndispatchedReservedJobs(
  reservedJobs: AnalysisJob[],
  startIndex: number,
  analysisJobsRepository: AnalysisJobsRepository,
  context: AnalysisWorkerServiceContext,
): Promise<
  Array<{
    jobId: string;
    type: AnalysisJob["type"];
    status: AnalysisJob["status"] | "lease_expired";
    errorCode: string;
  }>
> {
  const batchAbortFailure: AnalysisJobError = {
    code: "ANALYSIS_JOB_BATCH_ABORTED",
    message: "다른 작업 상태 전환 저장에 실패해 이번 배치를 중단했습니다.",
    category: "transient",
    retryable: true,
  };

  const releasedJobs: Array<{
    jobId: string;
    type: AnalysisJob["type"];
    status: AnalysisJob["status"] | "lease_expired";
    errorCode: string;
  }> = [];

  for (const reservedJob of reservedJobs.slice(startIndex)) {
    try {
      const releasedJob = await analysisJobsRepository.releaseReservedAnalysisJob(
        context.supabaseClient,
        {
          jobId: reservedJob.id,
          startedAt: reservedJob.startedAt ?? reservedJob.createdAt,
          error: batchAbortFailure,
        },
      );

      if (!releasedJob) {
        releasedJobs.push({
          jobId: reservedJob.id,
          type: reservedJob.type,
          status: "lease_expired",
          errorCode: batchAbortFailure.code,
        });
        continue;
      }

      releasedJobs.push({
        jobId: releasedJob.id,
        type: releasedJob.type,
        status: releasedJob.status,
        errorCode: batchAbortFailure.code,
      });
    } catch (error: unknown) {
      logger.error(
        "analysis_job_service.worker.release_transition_failed",
        {
          jobId: reservedJob.id,
          type: reservedJob.type,
          code: batchAbortFailure.code,
        },
        error,
      );

      releasedJobs.push({
        jobId: reservedJob.id,
        type: reservedJob.type,
        status: "lease_expired",
        errorCode: batchAbortFailure.code,
      });
    }
  }

  return releasedJobs;
}

/**
 * Classifies thrown worker errors into retryable or permanent job failures.
 */
export function classifyAnalysisJobFailure(error: unknown): AnalysisJobError {
  if (
    error &&
    typeof error === "object" &&
    "code" in error &&
    "message" in error &&
    "category" in error &&
    "retryable" in error
  ) {
    const candidate = error as {
      code: string;
      message: string;
      category: AnalysisJobFailureCategory;
      retryable: boolean;
      details?: Record<string, unknown>;
    };

    return {
      code: candidate.code,
      message: candidate.message,
      category: candidate.category,
      retryable: candidate.retryable,
      ...(candidate.details ? { details: candidate.details } : {}),
    };
  }

  const message =
    error instanceof Error ? error.message : "알 수 없는 분석 작업 오류가 발생했습니다.";
  const matchedTransientCode = Array.from(TRANSIENT_ERROR_CODES).find((code) =>
    message.includes(code),
  );

  if (matchedTransientCode) {
    return {
      code: matchedTransientCode,
      message,
      category: "transient",
      retryable: true,
    };
  }

  if (message.includes("OPENAI_API_ERROR_4")) {
    return {
      code: "LLM_API_CLIENT_ERROR",
      message,
      category: "permanent",
      retryable: false,
    };
  }

  return {
    code: "UNEXPECTED_ERROR",
    message,
    category: "permanent",
    retryable: false,
  };
}

/**
 * Creates a pending analysis job for the authenticated user.
 */
export async function enqueueAnalysisJobForUser(
  input: EnqueueAnalysisJobInput,
  context: AnalysisJobServiceContext,
): Promise<ActionResult<{ job: AnalysisJob }>> {
  const analysisJobsRepository = getAnalysisJobsRepository(context);

  try {
    const handlers = context.handlers ?? defaultAnalysisJobRunners;
    if (!hasAnalysisJobRunner(input.type, handlers)) {
      return {
        success: false,
        error: createUnsupportedAnalysisJobTypeError(input.type),
      };
    }

    const activeJobCount =
      await analysisJobsRepository.countActiveAnalysisJobsForUser(
        context.supabaseClient,
        context.user.id,
      );

    if (activeJobCount >= ANALYSIS_JOB_ACTIVE_LIMIT) {
      return {
        success: false,
        error: createActiveAnalysisJobLimitExceededError(),
      };
    }

    const job = await analysisJobsRepository.enqueueAnalysisJobForUser(
      context.supabaseClient,
      {
        userId: context.user.id,
        workId: input.workId,
        episodeId: input.episodeId,
        type: input.type,
        inputParams: input.params,
        inputHash: input.inputHash,
      },
    );

    return {
      success: true,
      data: { job },
    };
  } catch (error: unknown) {
    if (error instanceof RepositoryError) {
      return {
        success: false,
        error: mapAnalysisJobRepositoryErrorToApiError(error),
      };
    }

    logger.error(
      "analysis_job_service.enqueue.failed",
      { userId: context.user.id, workId: input.workId, type: input.type },
      error,
    );

    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

/**
 * Gets a single analysis job owned by the authenticated user.
 */
export async function getAnalysisJobForUser(
  input: { jobId: string },
  context: AnalysisJobServiceContext,
): Promise<ActionResult<{ job: AnalysisJob }>> {
  const analysisJobsRepository = getAnalysisJobsRepository(context);

  try {
    const job = await analysisJobsRepository.getAnalysisJobByIdForUser(
      context.supabaseClient,
      {
        jobId: input.jobId,
        userId: context.user.id,
      },
    );

    if (!job) {
      return {
        success: false,
        error: createAnalysisJobNotFoundError(),
      };
    }

    return {
      success: true,
      data: { job },
    };
  } catch (error: unknown) {
    logger.error(
      "analysis_job_service.get.failed",
      { userId: context.user.id, jobId: input.jobId },
      error,
    );
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

/**
 * Reserves and executes one worker batch.
 */
export async function runAnalysisWorkerBatch(
  input: AnalysisWorkerRequest,
  context: AnalysisWorkerServiceContext,
): Promise<
  ActionResult<{
    reservedCount: number;
    completedCount: number;
    failedCount: number;
    retriedCount: number;
    jobs: Array<{
      jobId: string;
      type: AnalysisJob["type"];
      status: AnalysisJob["status"] | "lease_expired";
      errorCode?: string;
    }>;
  }>
> {
  const analysisJobsRepository = getAnalysisJobsRepository(context);
  const dispatchAnalysisJob =
    context.dispatchAnalysisJob ?? defaultDispatchAnalysisJob;
  const handlers = context.handlers ?? defaultAnalysisJobRunners;

  try {
    const reservedJobs = await analysisJobsRepository.reserveAnalysisJobs(
      context.supabaseClient,
      {
        batchSize: input.batchSize,
        timeoutSeconds: ANALYSIS_JOB_TIMEOUT_SECONDS,
      },
    );

    let completedCount = 0;
    let failedCount = 0;
    let retriedCount = 0;
    const jobs: Array<{
      jobId: string;
      type: AnalysisJob["type"];
      status: AnalysisJob["status"] | "lease_expired";
      errorCode?: string;
    }> = [];

    for (const [jobIndex, job] of reservedJobs.entries()) {
      let dispatchResult: AnalysisJobDispatchResult;

      try {
        dispatchResult = await dispatchAnalysisJob(job, handlers);
      } catch (error: unknown) {
        const failure = classifyAnalysisJobFailure(error);
        const failedJobResult = await failReservedAnalysisJobSafely(
          analysisJobsRepository,
          context,
          {
            job,
            error: failure,
            retryable: failure.retryable,
          },
        );

        logger.error(
          "analysis_job_service.worker.dispatch_failed",
          { jobId: job.id, type: job.type, code: failure.code },
          error,
        );

        if (!failedJobResult.success) {
          jobs.push({
            jobId: job.id,
            type: job.type,
            status: "lease_expired",
            errorCode: failure.code,
          });
          failedCount += 1;

          const releasedJobs = await releaseUndispatchedReservedJobs(
            reservedJobs,
            jobIndex + 1,
            analysisJobsRepository,
            context,
          );

          for (const releasedJob of releasedJobs) {
            jobs.push(releasedJob);
            if (releasedJob.status !== "pending") {
              failedCount += 1;
            }
          }

          break;
        }

        const failedJob = failedJobResult.job;
        if (!failedJob) {
          jobs.push({
            jobId: job.id,
            type: job.type,
            status: "lease_expired",
            errorCode: failure.code,
          });
          failedCount += 1;
          continue;
        }

        jobs.push({
          jobId: failedJob.id,
          type: failedJob.type,
          status: failedJob.status,
          errorCode: failure.code,
        });

        if (failedJob.status === "pending") {
          retriedCount += 1;
        } else {
          failedCount += 1;
        }
        continue;
      }

      if (dispatchResult.success) {
        try {
          const completedJob =
            await analysisJobsRepository.completeReservedAnalysisJob(
              context.supabaseClient,
              {
                jobId: job.id,
                startedAt: job.startedAt ?? job.createdAt,
                resultSummary: dispatchResult.completion.resultSummary,
                tokenUsage: dispatchResult.completion.tokenUsage,
                model: dispatchResult.completion.model,
                estimatedCostKrw: dispatchResult.completion.estimatedCostKrw,
              },
            );

          if (!completedJob) {
            jobs.push({
              jobId: job.id,
              type: job.type,
              status: "lease_expired",
            });
            failedCount += 1;
            continue;
          }

          jobs.push({
            jobId: completedJob.id,
            type: completedJob.type,
            status: completedJob.status,
          });
          completedCount += 1;
        } catch (error: unknown) {
          logger.error(
            "analysis_job_service.worker.complete_failed",
            { jobId: job.id, type: job.type },
            error,
          );

          const finalizationFailure = {
            code: "ANALYSIS_JOB_FINALIZATION_FAILED",
            message: "분석 잡 완료 상태를 저장하지 못했습니다.",
            category: "transient" as const,
            retryable: true,
          };

          const failedJobResult = await failReservedAnalysisJobSafely(
            analysisJobsRepository,
            context,
            {
              job,
              error: finalizationFailure,
              retryable: finalizationFailure.retryable,
            },
          );

          if (!failedJobResult.success) {
            jobs.push({
              jobId: job.id,
              type: job.type,
              status: "lease_expired",
              errorCode: finalizationFailure.code,
            });
            failedCount += 1;

            const releasedJobs = await releaseUndispatchedReservedJobs(
              reservedJobs,
              jobIndex + 1,
              analysisJobsRepository,
              context,
            );

            for (const releasedJob of releasedJobs) {
              jobs.push(releasedJob);
              if (releasedJob.status !== "pending") {
                failedCount += 1;
              }
            }

            break;
          }

          const failedJob = failedJobResult.job;
          if (!failedJob) {
            jobs.push({
              jobId: job.id,
              type: job.type,
              status: "lease_expired",
              errorCode: finalizationFailure.code,
            });
          } else {
            jobs.push({
              jobId: failedJob.id,
              type: failedJob.type,
              status: failedJob.status,
              errorCode: finalizationFailure.code,
            });
          }

          if (failedJob?.status === "pending") {
            retriedCount += 1;
          } else {
            failedCount += 1;
          }
          continue;
        }

        continue;
      }

      const failedJobResult = await failReservedAnalysisJobSafely(
        analysisJobsRepository,
        context,
        {
          job,
          error: dispatchResult.failure,
          retryable: dispatchResult.failure.retryable,
        },
      );

      if (!failedJobResult.success) {
        jobs.push({
          jobId: job.id,
          type: job.type,
          status: "lease_expired",
          errorCode: dispatchResult.failure.code,
        });
        failedCount += 1;
        const releasedJobs = await releaseUndispatchedReservedJobs(
          reservedJobs,
          jobIndex + 1,
          analysisJobsRepository,
          context,
        );

        for (const releasedJob of releasedJobs) {
          jobs.push(releasedJob);
          if (releasedJob.status !== "pending") {
            failedCount += 1;
          }
        }

        break;
      }

      const failedJob = failedJobResult.job;
      if (!failedJob) {
        jobs.push({
          jobId: job.id,
          type: job.type,
          status: "lease_expired",
          errorCode: dispatchResult.failure.code,
        });
        failedCount += 1;
        continue;
      }

      jobs.push({
        jobId: failedJob.id,
        type: failedJob.type,
        status: failedJob.status,
        errorCode: dispatchResult.failure.code,
      });

      if (failedJob.status === "pending") {
        retriedCount += 1;
      } else {
        failedCount += 1;
      }
    }

    return {
      success: true,
      data: {
        reservedCount: reservedJobs.length,
        completedCount,
        failedCount,
        retriedCount,
        jobs,
      },
    };
  } catch (error: unknown) {
    logger.error("analysis_job_service.worker.run_failed", undefined, error);
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}
