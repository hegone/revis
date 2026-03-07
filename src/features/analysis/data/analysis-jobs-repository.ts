import type { PostgrestError } from "@supabase/supabase-js";
import {
  ANALYSIS_JOB_DEFAULT_MAX_RETRIES,
  ANALYSIS_JOB_TIMEOUT_SECONDS,
  ANALYSIS_WORKER_DEFAULT_BATCH_SIZE,
  analysisJobRecordSchema,
  mapAnalysisJobRecord,
  type AnalysisJob,
  type AnalysisJobError,
  type AnalysisJobResultSummary,
  type AnalysisJobTokenUsage,
  type AnalysisJobType,
} from "@/core/types/analysis-job";
import { createRepositoryError } from "@/core/db/create-repository-error";
import { RepositoryError } from "@/core/db/repository-error";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof import("@/core/db/supabase/server").createServerSupabaseClient>
>;

const ANALYSIS_JOB_SELECT_COLUMNS =
  "id, work_id, user_id, episode_id, type, status, input_params, input_hash, result, model, token_usage, error, retry_count, max_retries, created_at, started_at, finished_at, estimated_cost_krw";

function createAnalysisJobsRepositoryError(
  code: string,
  message: string,
  postgrestError: PostgrestError | null,
): RepositoryError {
  return createRepositoryError(code, message, postgrestError);
}

/**
 * Represents data-layer operations for `analysis_jobs`.
 */
export interface AnalysisJobsRepository {
  countActiveAnalysisJobsForUser: (
    supabaseClient: ServerSupabaseClient,
    userId: string,
  ) => Promise<number>;
  enqueueAnalysisJobForUser: (
    supabaseClient: ServerSupabaseClient,
    input: {
      userId: string;
      workId: string;
      episodeId?: string;
      type: AnalysisJobType;
      inputParams?: Record<string, unknown>;
      inputHash?: string;
      maxRetries?: number;
    },
  ) => Promise<AnalysisJob>;
  getAnalysisJobByIdForUser: (
    supabaseClient: ServerSupabaseClient,
    input: { jobId: string; userId: string },
  ) => Promise<AnalysisJob | null>;
  reserveAnalysisJobs: (
    supabaseClient: ServerSupabaseClient,
    input?: { batchSize?: number; timeoutSeconds?: number },
  ) => Promise<AnalysisJob[]>;
  completeReservedAnalysisJob: (
    supabaseClient: ServerSupabaseClient,
    input: {
      jobId: string;
      startedAt: string;
      resultSummary: AnalysisJobResultSummary | null;
      tokenUsage?: AnalysisJobTokenUsage;
      model?: string;
      estimatedCostKrw?: number;
    },
  ) => Promise<AnalysisJob | null>;
  failReservedAnalysisJob: (
    supabaseClient: ServerSupabaseClient,
    input: {
      jobId: string;
      startedAt: string;
      error: AnalysisJobError;
      retryable: boolean;
    },
  ) => Promise<AnalysisJob | null>;
  releaseReservedAnalysisJob: (
    supabaseClient: ServerSupabaseClient,
    input: {
      jobId: string;
      startedAt: string;
      error: AnalysisJobError;
    },
  ) => Promise<AnalysisJob | null>;
}

/**
 * Provides repository methods for analysis job CRUD and worker state transitions.
 */
export const analysisJobsRepository: AnalysisJobsRepository = {
  async countActiveAnalysisJobsForUser(supabaseClient, userId) {
    const { count, error } = await supabaseClient
      .from("analysis_jobs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("status", "running");

    if (error) {
      throw createAnalysisJobsRepositoryError(
        "ANALYSIS_JOBS_COUNT_FAILED",
        "활성 분석 잡 수를 조회하지 못했습니다.",
        error,
      );
    }

    return count ?? 0;
  },

  async enqueueAnalysisJobForUser(supabaseClient, input) {
    const rpcResult = await supabaseClient
      .rpc("enqueue_analysis_job", {
        p_user_id: input.userId,
        p_work_id: input.workId,
        p_episode_id: input.episodeId ?? null,
        p_type: input.type,
        p_input_params: input.inputParams ?? {},
        p_input_hash: input.inputHash ?? null,
        p_max_retries: input.maxRetries ?? ANALYSIS_JOB_DEFAULT_MAX_RETRIES,
      })
      .single();

    if (rpcResult.error) {
      throw createAnalysisJobsRepositoryError(
        "ANALYSIS_JOB_ENQUEUE_FAILED",
        "분석 잡을 생성하지 못했습니다.",
        rpcResult.error,
      );
    }

    const parsed = analysisJobRecordSchema.safeParse(rpcResult.data);
    if (!parsed.success) {
      throw new RepositoryError(
        "ANALYSIS_JOB_ENQUEUE_PARSE_FAILED",
        "생성된 분석 잡 응답 파싱에 실패했습니다.",
      );
    }

    return mapAnalysisJobRecord(parsed.data);
  },

  async getAnalysisJobByIdForUser(supabaseClient, input) {
    const { data, error } = await supabaseClient
      .from("analysis_jobs")
      .select(ANALYSIS_JOB_SELECT_COLUMNS)
      .eq("id", input.jobId)
      .eq("user_id", input.userId)
      .maybeSingle();

    if (error) {
      throw createAnalysisJobsRepositoryError(
        "ANALYSIS_JOB_QUERY_FAILED",
        "분석 잡을 조회하지 못했습니다.",
        error,
      );
    }

    if (!data) {
      return null;
    }

    const parsed = analysisJobRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "ANALYSIS_JOB_PARSE_FAILED",
        "분석 잡 응답 파싱에 실패했습니다.",
      );
    }

    return mapAnalysisJobRecord(parsed.data);
  },

  async reserveAnalysisJobs(supabaseClient, input = {}) {
    const { data, error } = await supabaseClient.rpc("reserve_analysis_jobs", {
      p_batch_size: input.batchSize ?? ANALYSIS_WORKER_DEFAULT_BATCH_SIZE,
      p_timeout_seconds: input.timeoutSeconds ?? ANALYSIS_JOB_TIMEOUT_SECONDS,
    });

    if (error) {
      throw createAnalysisJobsRepositoryError(
        "ANALYSIS_JOB_RESERVE_FAILED",
        "대기 중인 분석 잡을 예약하지 못했습니다.",
        error,
      );
    }

    const parsed = analysisJobRecordSchema.array().safeParse(data ?? []);
    if (!parsed.success) {
      throw new RepositoryError(
        "ANALYSIS_JOB_RESERVE_PARSE_FAILED",
        "예약된 분석 잡 응답 파싱에 실패했습니다.",
      );
    }

    return parsed.data.map(mapAnalysisJobRecord);
  },

  async completeReservedAnalysisJob(supabaseClient, input) {
    const rpcResult = await supabaseClient
      .rpc("complete_analysis_job", {
        p_job_id: input.jobId,
        p_started_at: input.startedAt,
        p_result: input.resultSummary,
        p_token_usage: input.tokenUsage ?? null,
        p_model: input.model ?? null,
        p_estimated_cost_krw: input.estimatedCostKrw ?? null,
      })
      .maybeSingle();

    if (rpcResult.error) {
      throw createAnalysisJobsRepositoryError(
        "ANALYSIS_JOB_COMPLETE_FAILED",
        "분석 잡 완료 상태를 반영하지 못했습니다.",
        rpcResult.error,
      );
    }

    if (!rpcResult.data) {
      return null;
    }

    const parsed = analysisJobRecordSchema.safeParse(rpcResult.data);
    if (!parsed.success) {
      throw new RepositoryError(
        "ANALYSIS_JOB_COMPLETE_PARSE_FAILED",
        "완료된 분석 잡 응답 파싱에 실패했습니다.",
      );
    }

    return mapAnalysisJobRecord(parsed.data);
  },

  async failReservedAnalysisJob(supabaseClient, input) {
    const rpcResult = await supabaseClient
      .rpc("fail_analysis_job", {
        p_job_id: input.jobId,
        p_started_at: input.startedAt,
        p_error: input.error,
        p_retryable: input.retryable,
      })
      .maybeSingle();

    if (rpcResult.error) {
      throw createAnalysisJobsRepositoryError(
        "ANALYSIS_JOB_FAIL_FAILED",
        "분석 잡 실패 상태를 반영하지 못했습니다.",
        rpcResult.error,
      );
    }

    if (!rpcResult.data) {
      return null;
    }

    const parsed = analysisJobRecordSchema.safeParse(rpcResult.data);
    if (!parsed.success) {
      throw new RepositoryError(
        "ANALYSIS_JOB_FAIL_PARSE_FAILED",
        "실패 처리된 분석 잡 응답 파싱에 실패했습니다.",
      );
    }

    return mapAnalysisJobRecord(parsed.data);
  },

  async releaseReservedAnalysisJob(supabaseClient, input) {
    const { data, error } = await supabaseClient
      .from("analysis_jobs")
      .update({
        status: "pending",
        started_at: null,
        finished_at: null,
        error: input.error,
      })
      .eq("id", input.jobId)
      .eq("status", "running")
      .eq("started_at", input.startedAt)
      .select(ANALYSIS_JOB_SELECT_COLUMNS)
      .maybeSingle();

    if (error) {
      throw createAnalysisJobsRepositoryError(
        "ANALYSIS_JOB_RELEASE_FAILED",
        "예약된 분석 잡을 다시 대기 상태로 되돌리지 못했습니다.",
        error,
      );
    }

    if (!data) {
      return null;
    }

    const parsed = analysisJobRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "ANALYSIS_JOB_RELEASE_PARSE_FAILED",
        "재대기 처리된 분석 잡 응답 파싱에 실패했습니다.",
      );
    }

    return mapAnalysisJobRecord(parsed.data);
  },
};
