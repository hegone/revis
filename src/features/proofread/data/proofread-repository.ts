import { createRepositoryError } from "@/core/db/create-repository-error";
import { RepositoryError } from "@/core/db/repository-error";
import {
  analysisJobErrorSchema,
  analysisJobRecordSchema,
  type AnalysisJob,
  type AnalysisJobError,
  type AnalysisJobStatus,
  type AnalysisJobTokenUsage,
} from "@/core/types/analysis-job";
import { proofreadResultSchema, type ProofreadResult } from "@/core/types/proofread";
import { z } from "zod";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof import("@/core/db/supabase/server").createServerSupabaseClient>
>;

const ANALYSIS_JOB_SELECT_COLUMNS =
  "id, work_id, user_id, episode_id, type, status, input_params, input_hash, result, model, token_usage, error, retry_count, max_retries, created_at, started_at, finished_at, estimated_cost_krw";

const proofreadEpisodeRecordSchema = z.object({
  id: z.string().uuid(),
  work_id: z.string().uuid(),
  content_text: z.string().nullable(),
  content_json: z.unknown().nullable(),
  version: z.number().int().positive(),
});

const createdProofreadJobRpcResultSchema = analysisJobRecordSchema.extend({
  result_code: z.literal("created"),
});

const concurrentLimitExceededProofreadJobRpcResultSchema = z.object({
  result_code: z.literal("concurrent_limit_exceeded"),
  id: z.null(),
  work_id: z.null(),
  user_id: z.null(),
  episode_id: z.null(),
  type: z.null(),
  status: z.null(),
  input_params: z.null(),
  input_hash: z.null(),
  result: z.null(),
  model: z.null(),
  token_usage: z.null(),
  error: z.null(),
  retry_count: z.null(),
  max_retries: z.null(),
  created_at: z.null(),
  started_at: z.null(),
  finished_at: z.null(),
  estimated_cost_krw: z.null(),
});

const createProofreadJobRpcResultSchema = z.discriminatedUnion("result_code", [
  createdProofreadJobRpcResultSchema,
  concurrentLimitExceededProofreadJobRpcResultSchema,
]);

function mapAnalysisJobRecord(
  record: z.infer<typeof analysisJobRecordSchema>,
): AnalysisJob {
  return {
    id: record.id,
    workId: record.work_id,
    userId: record.user_id,
    episodeId: record.episode_id,
    type: record.type,
    status: record.status,
    inputParams: record.input_params,
    inputHash: record.input_hash,
    result: record.result,
    model: record.model,
    tokenUsage: record.token_usage,
    error: record.error,
    retryCount: record.retry_count,
    maxRetries: record.max_retries,
    createdAt: record.created_at,
    startedAt: record.started_at,
    finishedAt: record.finished_at,
    estimatedCostKrw: record.estimated_cost_krw,
  };
}

export interface ProofreadJobUpdate {
  status: AnalysisJobStatus;
  result?: ProofreadResult;
  error?: AnalysisJobError;
  tokenUsage?: AnalysisJobTokenUsage;
  model?: string;
  retryCount?: number;
}

export interface ProofreadEpisodeSource {
  id: string;
  workId: string;
  contentText: string | null;
  contentJson: unknown | null;
  version: number;
}

export type CreateProofreadJobResult =
  | {
    outcome: "created";
    job: AnalysisJob;
  }
  | {
    outcome: "concurrent_limit_exceeded";
  };

export interface ProofreadRepository {
  createProofreadJob: (
    supabaseClient: ServerSupabaseClient,
    input: {
      workId: string;
      userId: string;
      episodeId: string;
      inputParams?: Record<string, unknown>;
      inputHash?: string;
    },
  ) => Promise<CreateProofreadJobResult>;
  getProofreadJob: (
    supabaseClient: ServerSupabaseClient,
    jobId: string,
  ) => Promise<AnalysisJob | null>;
  updateJobStatus: (
    supabaseClient: ServerSupabaseClient,
    jobId: string,
    update: ProofreadJobUpdate,
  ) => Promise<void>;
  countRunningJobs: (
    supabaseClient: ServerSupabaseClient,
    userId: string,
  ) => Promise<number>;
  countMonthlyProofreadJobs: (
    supabaseClient: ServerSupabaseClient,
    userId: string,
    range: { start: string; end: string },
  ) => Promise<number>;
  getEpisodeForProofread: (
    supabaseClient: ServerSupabaseClient,
    input: { workId: string; episodeId: string },
  ) => Promise<ProofreadEpisodeSource | null>;
  updateEpisodeContentForProofread: (
    supabaseClient: ServerSupabaseClient,
    input: {
      workId: string;
      episodeId: string;
      contentJson: unknown;
      contentText: string;
      charCount: number;
      charCountWithSpaces: number;
      nextVersion: number;
      expectedCurrentVersion: number;
    },
  ) => Promise<ProofreadEpisodeSource | null>;
}

export const proofreadRepository: ProofreadRepository = {
  async createProofreadJob(supabaseClient, input) {
    const { data, error } = await supabaseClient
      .rpc("create_proofread_job_if_slot_available", {
        p_work_id: input.workId,
        p_episode_id: input.episodeId,
        p_input_params: input.inputParams ?? null,
        p_input_hash: input.inputHash ?? null,
      })
      .single();

    if (error) {
      throw createRepositoryError(
        "PROOFREAD_JOB_CREATE_FAILED",
        "교정 작업을 생성하지 못했습니다.",
        error,
      );
    }

    const parsed = createProofreadJobRpcResultSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "PROOFREAD_JOB_CREATE_PARSE_FAILED",
        "생성된 교정 작업 응답 파싱에 실패했습니다.",
      );
    }

    if (parsed.data.result_code === "concurrent_limit_exceeded") {
      return {
        outcome: "concurrent_limit_exceeded",
      };
    }

    return {
      outcome: "created",
      job: mapAnalysisJobRecord(parsed.data),
    };
  },

  async getProofreadJob(supabaseClient, jobId) {
    const { data, error } = await supabaseClient
      .from("analysis_jobs")
      .select(ANALYSIS_JOB_SELECT_COLUMNS)
      .eq("id", jobId)
      .eq("type", "proofread")
      .maybeSingle();

    if (error) {
      throw createRepositoryError(
        "PROOFREAD_JOB_QUERY_FAILED",
        "교정 작업을 조회하지 못했습니다.",
        error,
      );
    }

    if (!data) {
      return null;
    }

    const parsed = analysisJobRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "PROOFREAD_JOB_QUERY_PARSE_FAILED",
        "교정 작업 응답 파싱에 실패했습니다.",
      );
    }

    return mapAnalysisJobRecord(parsed.data);
  },

  async updateJobStatus(supabaseClient, jobId, update) {
    if (update.result !== undefined) {
      proofreadResultSchema.parse(update.result);
    }
    if (update.error !== undefined) {
      analysisJobErrorSchema.parse(update.error);
    }

    const { error } = await supabaseClient
      .from("analysis_jobs")
      .update({
        status: update.status,
        ...(update.result !== undefined ? { result: update.result } : {}),
        ...(update.error !== undefined ? { error: update.error } : {}),
        ...(update.tokenUsage !== undefined ? { token_usage: update.tokenUsage } : {}),
        ...(update.model !== undefined ? { model: update.model } : {}),
        ...(update.retryCount !== undefined ? { retry_count: update.retryCount } : {}),
        ...(update.status === "running"
          ? { started_at: new Date().toISOString(), finished_at: null }
          : {}),
        ...(update.status === "completed" ||
        update.status === "failed" ||
        update.status === "cancelled"
          ? { finished_at: new Date().toISOString() }
          : {}),
      })
      .eq("id", jobId)
      .eq("type", "proofread");

    if (error) {
      throw createRepositoryError(
        "PROOFREAD_JOB_UPDATE_FAILED",
        "교정 작업 상태를 갱신하지 못했습니다.",
        error,
      );
    }
  },

  async countRunningJobs(supabaseClient, userId) {
    const { count, error } = await supabaseClient
      .from("analysis_jobs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .in("status", ["pending", "running"]);

    if (error) {
      throw createRepositoryError(
        "PROOFREAD_JOB_COUNT_FAILED",
        "진행 중인 교정 작업 수를 조회하지 못했습니다.",
        error,
      );
    }

    return count ?? 0;
  },

  async countMonthlyProofreadJobs(supabaseClient, userId, range) {
    const { count, error } = await supabaseClient
      .from("analysis_jobs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("type", "proofread")
      .gte("created_at", range.start)
      .lt("created_at", range.end);

    if (error) {
      throw createRepositoryError(
        "PROOFREAD_MONTHLY_COUNT_FAILED",
        "월간 교정 사용량을 조회하지 못했습니다.",
        error,
      );
    }

    return count ?? 0;
  },

  async getEpisodeForProofread(supabaseClient, input) {
    const { data, error } = await supabaseClient
      .from("episodes")
      .select("id, work_id, content_text, content_json, version")
      .eq("work_id", input.workId)
      .eq("id", input.episodeId)
      .maybeSingle();

    if (error) {
      throw createRepositoryError(
        "PROOFREAD_EPISODE_QUERY_FAILED",
        "교정 대상 회차를 조회하지 못했습니다.",
        error,
      );
    }

    if (!data) {
      return null;
    }

    const parsed = proofreadEpisodeRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "PROOFREAD_EPISODE_PARSE_FAILED",
        "교정 대상 회차 응답 파싱에 실패했습니다.",
      );
    }

    return {
      id: parsed.data.id,
      workId: parsed.data.work_id,
      contentText: parsed.data.content_text,
      contentJson: parsed.data.content_json,
      version: parsed.data.version,
    };
  },

  async updateEpisodeContentForProofread(supabaseClient, input) {
    const { data, error } = await supabaseClient
      .from("episodes")
      .update({
        content_json: input.contentJson,
        content_text: input.contentText,
        char_count: input.charCount,
        char_count_with_spaces: input.charCountWithSpaces,
        version: input.nextVersion,
      })
      .eq("id", input.episodeId)
      .eq("work_id", input.workId)
      .eq("version", input.expectedCurrentVersion)
      .select("id, work_id, content_text, content_json, version")
      .maybeSingle();

    if (error) {
      throw createRepositoryError(
        "PROOFREAD_EPISODE_UPDATE_FAILED",
        "교정 결과를 회차에 반영하지 못했습니다.",
        error,
      );
    }

    if (!data) {
      return null;
    }

    const parsed = proofreadEpisodeRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "PROOFREAD_EPISODE_UPDATE_PARSE_FAILED",
        "교정 반영 회차 응답 파싱에 실패했습니다.",
      );
    }

    return {
      id: parsed.data.id,
      workId: parsed.data.work_id,
      contentText: parsed.data.content_text,
      contentJson: parsed.data.content_json,
      version: parsed.data.version,
    };
  },
};
