import { z } from "zod";
import type { CodexSuggestion, SuggestionStatus, SuggestionType } from "@/core/types/codex";
import { codexSuggestionRecordSchema } from "@/core/types/codex";
import { createRepositoryError } from "@/core/db/create-repository-error";
import { RepositoryError } from "@/core/db/repository-error";
import type { PostgrestError } from "@supabase/supabase-js";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof import("@/core/db/supabase/server").createServerSupabaseClient>
>;

type RpcMaybeSingleResponse = Promise<{
  data: unknown;
  error: PostgrestError | null;
}>;

type SuggestionResolutionRpcClient = ServerSupabaseClient & {
  rpc: (
    fn: string,
    args: Record<string, unknown>,
  ) => {
    maybeSingle: () => RpcMaybeSingleResponse;
  };
};

const CODEX_SUGGESTION_SELECT_COLUMNS =
  "id, work_id, job_id, episode_id, suggestion_type, category, target_entry_id, suggested_data, reasoning, status, resolved_at, created_at";

function mapSuggestionRecord(
  record: z.infer<typeof codexSuggestionRecordSchema>,
): CodexSuggestion {
  return {
    id: record.id,
    workId: record.work_id,
    jobId: record.job_id,
    episodeId: record.episode_id,
    suggestionType: record.suggestion_type,
    category: record.category,
    targetEntryId: record.target_entry_id,
    suggestedData: record.suggested_data,
    reasoning: record.reasoning,
    status: record.status,
    resolvedAt: record.resolved_at,
    createdAt: record.created_at,
  };
}

export interface CodexSuggestionsRepository {
  getByIdForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    suggestionId: string,
  ) => Promise<CodexSuggestion | null>;
  listPendingForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    suggestionType?: SuggestionType,
  ) => Promise<CodexSuggestion[]>;
  updateStatus: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    suggestionId: string,
    status: SuggestionStatus,
    options?: {
      targetEntryId?: string;
    },
  ) => Promise<CodexSuggestion | null>;
  claimResolution: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    suggestionId: string,
  ) => Promise<CodexSuggestion | null>;
  completeResolution: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    suggestionId: string,
    status: Extract<SuggestionStatus, "approved" | "rejected" | "modified">,
    options?: {
      targetEntryId?: string;
    },
  ) => Promise<CodexSuggestion | null>;
  releaseResolution: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    suggestionId: string,
  ) => Promise<CodexSuggestion | null>;
  replacePendingExtractSettingsSuggestionsForEpisode: (
    supabaseClient: ServerSupabaseClient,
    input: {
      workId: string;
      jobId: string;
      episodeId: string;
      suggestions: Array<{
        suggestionType: Extract<SuggestionType, "new_entry" | "update_entry">;
        category: string;
        targetEntryId: string | null;
        suggestedData: Record<string, unknown>;
        reasoning: string | null;
      }>;
    },
  ) => Promise<CodexSuggestion[]>;
}

export const codexSuggestionsRepository: CodexSuggestionsRepository = {
  async getByIdForWork(supabaseClient, workId, suggestionId) {
    const { data, error } = await supabaseClient
      .from("codex_suggestions")
      .select(CODEX_SUGGESTION_SELECT_COLUMNS)
      .eq("id", suggestionId)
      .eq("work_id", workId)
      .maybeSingle();

    if (error) {
      throw createRepositoryError(
        "SUGGESTIONS_GET_FAILED",
        "제안을 조회하지 못했습니다.",
        error,
      );
    }

    if (!data) return null;

    const parsed = codexSuggestionRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "SUGGESTIONS_GET_PARSE_FAILED",
        "제안 조회 응답 파싱에 실패했습니다.",
      );
    }

    return mapSuggestionRecord(parsed.data);
  },

  async listPendingForWork(supabaseClient, workId, suggestionType) {
    let query = supabaseClient
      .from("codex_suggestions")
      .select(CODEX_SUGGESTION_SELECT_COLUMNS)
      .eq("work_id", workId)
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });

    if (suggestionType) {
      query = query.eq("suggestion_type", suggestionType);
    }

    const { data, error } = await query;

    if (error) {
      throw createRepositoryError(
        "SUGGESTIONS_LIST_FAILED",
        "제안 목록을 조회하지 못했습니다.",
        error,
      );
    }

    const parsed = codexSuggestionRecordSchema.array().safeParse(data ?? []);
    if (!parsed.success) {
      throw new RepositoryError(
        "SUGGESTIONS_LIST_PARSE_FAILED",
        "제안 목록 응답 파싱에 실패했습니다.",
      );
    }

    return parsed.data.map(mapSuggestionRecord);
  },

  async updateStatus(supabaseClient, workId, suggestionId, status, options) {
    const { data, error } = await supabaseClient
      .from("codex_suggestions")
      .update({
        status,
        resolved_at: new Date().toISOString(),
        ...(options?.targetEntryId !== undefined
          ? { target_entry_id: options.targetEntryId }
          : {}),
      })
      .eq("id", suggestionId)
      .eq("work_id", workId)
      .select(CODEX_SUGGESTION_SELECT_COLUMNS)
      .maybeSingle();

    if (error) {
      throw createRepositoryError(
        "SUGGESTIONS_UPDATE_FAILED",
        "제안 상태를 변경하지 못했습니다.",
        error,
      );
    }

    if (!data) return null;

    const parsed = codexSuggestionRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "SUGGESTIONS_UPDATE_PARSE_FAILED",
        "제안 상태 변경 응답 파싱에 실패했습니다.",
      );
    }

    return mapSuggestionRecord(parsed.data);
  },

  async claimResolution(supabaseClient, workId, suggestionId) {
    const rpcResult = await (supabaseClient as SuggestionResolutionRpcClient)
      .rpc("claim_codex_suggestion_resolution", {
        p_work_id: workId,
        p_suggestion_id: suggestionId,
      })
      .maybeSingle();

    if (rpcResult.error) {
      throw createRepositoryError(
        "SUGGESTIONS_CLAIM_FAILED",
        "제안 처리 권한을 확보하지 못했습니다.",
        rpcResult.error,
      );
    }

    if (!rpcResult.data) {
      return null;
    }

    const parsed = codexSuggestionRecordSchema.safeParse(rpcResult.data);
    if (!parsed.success) {
      throw new RepositoryError(
        "SUGGESTIONS_CLAIM_PARSE_FAILED",
        "제안 claim 응답 파싱에 실패했습니다.",
      );
    }

    return mapSuggestionRecord(parsed.data);
  },

  async completeResolution(supabaseClient, workId, suggestionId, status, options) {
    const rpcResult = await (supabaseClient as SuggestionResolutionRpcClient)
      .rpc("complete_codex_suggestion_resolution", {
        p_work_id: workId,
        p_suggestion_id: suggestionId,
        p_resolution: status,
        p_target_entry_id: options?.targetEntryId ?? null,
      })
      .maybeSingle();

    if (rpcResult.error) {
      throw createRepositoryError(
        "SUGGESTIONS_COMPLETE_FAILED",
        "제안 처리 완료 상태를 기록하지 못했습니다.",
        rpcResult.error,
      );
    }

    if (!rpcResult.data) {
      return null;
    }

    const parsed = codexSuggestionRecordSchema.safeParse(rpcResult.data);
    if (!parsed.success) {
      throw new RepositoryError(
        "SUGGESTIONS_COMPLETE_PARSE_FAILED",
        "제안 완료 응답 파싱에 실패했습니다.",
      );
    }

    return mapSuggestionRecord(parsed.data);
  },

  async releaseResolution(supabaseClient, workId, suggestionId) {
    const rpcResult = await (supabaseClient as SuggestionResolutionRpcClient)
      .rpc("release_codex_suggestion_resolution", {
        p_work_id: workId,
        p_suggestion_id: suggestionId,
      })
      .maybeSingle();

    if (rpcResult.error) {
      throw createRepositoryError(
        "SUGGESTIONS_RELEASE_FAILED",
        "제안 처리 상태를 되돌리지 못했습니다.",
        rpcResult.error,
      );
    }

    if (!rpcResult.data) {
      return null;
    }

    const parsed = codexSuggestionRecordSchema.safeParse(rpcResult.data);
    if (!parsed.success) {
      throw new RepositoryError(
        "SUGGESTIONS_RELEASE_PARSE_FAILED",
        "제안 release 응답 파싱에 실패했습니다.",
      );
    }

    return mapSuggestionRecord(parsed.data);
  },

  async replacePendingExtractSettingsSuggestionsForEpisode(supabaseClient, input) {
    const { data, error } = await supabaseClient.rpc(
      "replace_pending_extract_settings_suggestions_for_episode",
      {
        p_work_id: input.workId,
        p_job_id: input.jobId,
        p_episode_id: input.episodeId,
        p_suggestions: input.suggestions.map((suggestion) => ({
          suggestionType: suggestion.suggestionType,
          category: suggestion.category,
          targetEntryId: suggestion.targetEntryId,
          suggestedData: suggestion.suggestedData,
          reasoning: suggestion.reasoning,
        })),
      },
    );

    if (error) {
      throw createRepositoryError(
        "SUGGESTIONS_REPLACE_FOR_EPISODE_FAILED",
        "같은 회차의 추출 제안을 교체하지 못했습니다.",
        error,
      );
    }

    const parsed = codexSuggestionRecordSchema.array().safeParse(data ?? []);
    if (!parsed.success) {
      throw new RepositoryError(
        "SUGGESTIONS_REPLACE_FOR_EPISODE_PARSE_FAILED",
        "추출 제안 교체 응답 파싱에 실패했습니다.",
      );
    }

    return parsed.data.map(mapSuggestionRecord);
  },
};
