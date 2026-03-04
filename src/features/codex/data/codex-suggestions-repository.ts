import { z } from "zod";
import type { CodexSuggestion, SuggestionStatus, SuggestionType } from "@/core/types/codex";
import { codexSuggestionRecordSchema } from "@/core/types/codex";
import { createRepositoryError } from "@/core/db/create-repository-error";
import { RepositoryError } from "@/core/db/repository-error";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof import("@/core/db/supabase/server").createServerSupabaseClient>
>;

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
  ) => Promise<CodexSuggestion | null>;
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

  async updateStatus(supabaseClient, workId, suggestionId, status) {
    const { data, error } = await supabaseClient
      .from("codex_suggestions")
      .update({
        status,
        resolved_at: new Date().toISOString(),
      })
      .eq("id", suggestionId)
      .eq("work_id", workId)
      .select("*")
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
};
