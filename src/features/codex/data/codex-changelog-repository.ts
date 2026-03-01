import { z } from "zod";
import type { CodexChangelog } from "@/core/types/codex";
import { codexChangelogRecordSchema } from "@/core/types/codex";
import { createRepositoryError } from "@/core/db/create-repository-error";
import { RepositoryError } from "@/core/db/repository-error";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof import("@/core/db/supabase/server").createServerSupabaseClient>
>;

function mapCodexChangelogRecord(
  record: z.infer<typeof codexChangelogRecordSchema>,
): CodexChangelog {
  return {
    id: record.id,
    codexEntryId: record.codex_entry_id,
    episodeId: record.episode_id,
    changeType: record.change_type,
    fieldName: record.field_name,
    oldValue: record.old_value,
    newValue: record.new_value,
    confirmedByAuthor: record.confirmed_by_author,
    createdAt: record.created_at,
  };
}

/**
 * Represents data-layer operations for codex changelog.
 */
export interface CodexChangelogRepository {
  createChangelogEntry: (
    supabaseClient: ServerSupabaseClient,
    input: {
      codexEntryId: string;
      episodeId?: string | null;
      changeType: CodexChangelog["changeType"];
      fieldName?: string | null;
      oldValue?: unknown | null;
      newValue?: unknown | null;
      confirmedByAuthor?: boolean;
    },
  ) => Promise<CodexChangelog>;
  listChangelogForEntry: (
    supabaseClient: ServerSupabaseClient,
    entryId: string,
    limit?: number,
  ) => Promise<CodexChangelog[]>;
  listRecentChangelogForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    limit?: number,
  ) => Promise<CodexChangelog[]>;
}

/**
 * Provides repository methods for codex changelog queries.
 */
export const codexChangelogRepository: CodexChangelogRepository = {
  async createChangelogEntry(supabaseClient, input) {
    const { data, error } = await supabaseClient
      .from("codex_changelog")
      .insert({
        codex_entry_id: input.codexEntryId,
        episode_id: input.episodeId ?? null,
        change_type: input.changeType,
        field_name: input.fieldName ?? null,
        old_value: input.oldValue ?? null,
        new_value: input.newValue ?? null,
        confirmed_by_author: input.confirmedByAuthor ?? false,
      })
      .select("*")
      .single();

    if (error) {
      throw createRepositoryError(
        "CODEX_CHANGELOG_CREATE_FAILED",
        "변경 이력을 기록하지 못했습니다.",
        error,
      );
    }

    const parsed = codexChangelogRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "CODEX_CHANGELOG_CREATE_PARSE_FAILED",
        "변경 이력 생성 응답 파싱에 실패했습니다.",
      );
    }

    return mapCodexChangelogRecord(parsed.data);
  },

  async listChangelogForEntry(supabaseClient, entryId, limit = 50) {
    const { data, error } = await supabaseClient
      .from("codex_changelog")
      .select("*")
      .eq("codex_entry_id", entryId)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      throw createRepositoryError(
        "CODEX_CHANGELOG_LIST_FAILED",
        "변경 이력을 조회하지 못했습니다.",
        error,
      );
    }

    const parsed = codexChangelogRecordSchema.array().safeParse(data ?? []);
    if (!parsed.success) {
      throw new RepositoryError(
        "CODEX_CHANGELOG_LIST_PARSE_FAILED",
        "변경 이력 응답 파싱에 실패했습니다.",
      );
    }

    return parsed.data.map(mapCodexChangelogRecord);
  },

  async listRecentChangelogForWork(supabaseClient, workId, limit = 50) {
    const { data: entryData, error: entryError } = await supabaseClient
      .from("codex_entries")
      .select("id")
      .eq("work_id", workId);

    if (entryError) {
      throw createRepositoryError(
        "CODEX_CHANGELOG_WORK_ENTRIES_FAILED",
        "변경 이력을 위한 설정 목록을 조회하지 못했습니다.",
        entryError,
      );
    }

    const entryIds = (entryData ?? []).map((row) => row.id).filter(Boolean);
    if (entryIds.length === 0) {
      return [];
    }

    const { data, error } = await supabaseClient
      .from("codex_changelog")
      .select("*")
      .in("codex_entry_id", entryIds)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      throw createRepositoryError(
        "CODEX_CHANGELOG_WORK_LIST_FAILED",
        "변경 이력을 조회하지 못했습니다.",
        error,
      );
    }

    const parsed = codexChangelogRecordSchema.array().safeParse(data ?? []);
    if (!parsed.success) {
      throw new RepositoryError(
        "CODEX_CHANGELOG_WORK_LIST_PARSE_FAILED",
        "변경 이력 응답 파싱에 실패했습니다.",
      );
    }

    return parsed.data.map(mapCodexChangelogRecord);
  },
};
