import { z } from "zod";
import type { CodexCategory, CodexEntry, CodexStatus } from "@/core/types/codex";
import { codexEntryRecordSchema, safeParseCodexAttributes } from "@/core/types/codex";
import { createRepositoryError } from "@/core/db/create-repository-error";
import { RepositoryError } from "@/core/db/repository-error";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof import("@/core/db/supabase/server").createServerSupabaseClient>
>;

type CodexSortKey = "name" | "created_at" | "updated_at" | "first_episode";
const DEFAULT_CODEX_SEARCH_LIMIT = 100;
const CODEX_ENTRY_SELECT_COLUMNS =
  "id, work_id, category, name, description, attributes, speech_samples, status, first_episode, last_episode, created_at, updated_at";

type CodexEntryListFilters = {
  category?: CodexCategory;
  status?: CodexStatus;
  sort?: { key: CodexSortKey; ascending: boolean };
  limit?: number;
};

function mapCodexEntryRecord(
  record: z.infer<typeof codexEntryRecordSchema>,
): CodexEntry {
  const attributesParsed = safeParseCodexAttributes(record.category, record.attributes);
  if (!attributesParsed.success) {
    throw new RepositoryError(
      "CODEX_ATTRIBUTES_PARSE_FAILED",
      "설정 attributes 파싱에 실패했습니다.",
    );
  }

  return {
    id: record.id,
    workId: record.work_id,
    category: record.category,
    name: record.name,
    description: record.description,
    attributes: attributesParsed.data as Record<string, unknown>,
    speechSamples: record.speech_samples,
    status: record.status,
    firstEpisode: record.first_episode,
    lastEpisode: record.last_episode,
    createdAt: record.created_at,
    updatedAt: record.updated_at,
  };
}

/**
 * Represents data-layer operations for codex entries.
 */
export interface CodexRepository {
  countCodexEntriesForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
  ) => Promise<number>;
  listCodexEntriesForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    filters?: CodexEntryListFilters,
  ) => Promise<CodexEntry[]>;
  getCodexEntryByIdForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    entryId: string,
  ) => Promise<CodexEntry | null>;
  createCodexEntryForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    input: {
      category: CodexCategory;
      name: string;
      description?: string;
      attributes?: Record<string, unknown>;
      speechSamples?: string[];
      status?: CodexStatus;
      firstEpisode?: number;
      lastEpisode?: number;
    },
  ) => Promise<CodexEntry>;
  updateCodexEntryForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    entryId: string,
    input: {
      name?: string;
      description?: string | null;
      attributes?: Record<string, unknown>;
      speechSamples?: string[];
      status?: CodexStatus;
      firstEpisode?: number | null;
      lastEpisode?: number | null;
    },
  ) => Promise<CodexEntry>;
  deleteCodexEntryForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    entryId: string,
  ) => Promise<void>;
  searchCodexEntriesByKeyword: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    query: string,
    filters?: CodexEntryListFilters,
  ) => Promise<CodexEntry[]>;
}

/**
 * Provides repository methods for codex entries CRUD.
 */
export const codexRepository: CodexRepository = {
  async countCodexEntriesForWork(supabaseClient, workId) {
    const { count, error } = await supabaseClient
      .from("codex_entries")
      .select("id", { count: "exact", head: true })
      .eq("work_id", workId);

    if (error) {
      throw createRepositoryError(
        "CODEX_COUNT_QUERY_FAILED",
        "설정 개수를 조회하지 못했습니다.",
        error,
      );
    }

    return count ?? 0;
  },

  async listCodexEntriesForWork(supabaseClient, workId, filters) {
    let query = supabaseClient
      .from("codex_entries")
      .select(CODEX_ENTRY_SELECT_COLUMNS)
      .eq("work_id", workId);

    if (filters?.category) {
      query = query.eq("category", filters.category);
    }

    if (filters?.status) {
      query = query.eq("status", filters.status);
    }

    const sortKey = filters?.sort?.key ?? "name";
    const sortAscending = filters?.sort?.ascending ?? true;
    query = query
      .order(sortKey, { ascending: sortAscending })
      .order("id", { ascending: sortAscending });
    if (filters?.limit !== undefined) {
      query = query.limit(filters.limit);
    }

    const { data, error } = await query;
    if (error) {
      throw createRepositoryError(
        "CODEX_LIST_QUERY_FAILED",
        "설정 목록을 조회하지 못했습니다.",
        error,
      );
    }

    const parsed = codexEntryRecordSchema.array().safeParse(data ?? []);
    if (!parsed.success) {
      throw new RepositoryError(
        "CODEX_LIST_PARSE_FAILED",
        "설정 목록 응답 파싱에 실패했습니다.",
      );
    }

    return parsed.data.map(mapCodexEntryRecord);
  },

  async getCodexEntryByIdForWork(supabaseClient, workId, entryId) {
    const { data, error } = await supabaseClient
      .from("codex_entries")
      .select(CODEX_ENTRY_SELECT_COLUMNS)
      .eq("id", entryId)
      .eq("work_id", workId)
      .maybeSingle();

    if (error) {
      throw createRepositoryError(
        "CODEX_GET_QUERY_FAILED",
        "설정을 조회하지 못했습니다.",
        error,
      );
    }

    if (!data) {
      return null;
    }

    const parsed = codexEntryRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "CODEX_GET_PARSE_FAILED",
        "설정 응답 파싱에 실패했습니다.",
      );
    }

    return mapCodexEntryRecord(parsed.data);
  },

  async createCodexEntryForWork(supabaseClient, workId, input) {
    const { data, error } = await supabaseClient
      .from("codex_entries")
      .insert({
        work_id: workId,
        category: input.category,
        name: input.name,
        description: input.description ?? null,
        attributes: input.attributes ?? {},
        speech_samples: input.speechSamples ?? [],
        status: input.status ?? "confirmed",
        first_episode: input.firstEpisode ?? null,
        last_episode: input.lastEpisode ?? null,
      })
      .select("*")
      .single();

    if (error) {
      throw createRepositoryError(
        "CODEX_CREATE_FAILED",
        "설정을 생성하지 못했습니다.",
        error,
      );
    }

    const parsed = codexEntryRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "CODEX_CREATE_PARSE_FAILED",
        "설정 생성 응답 파싱에 실패했습니다.",
      );
    }

    return mapCodexEntryRecord(parsed.data);
  },

  async updateCodexEntryForWork(supabaseClient, workId, entryId, input) {
    const updatePayload: Record<string, unknown> = {};
    if (input.name !== undefined) updatePayload.name = input.name;
    if (input.description !== undefined) updatePayload.description = input.description;
    if (input.attributes !== undefined) updatePayload.attributes = input.attributes;
    if (input.speechSamples !== undefined) updatePayload.speech_samples = input.speechSamples;
    if (input.status !== undefined) updatePayload.status = input.status;
    if (input.firstEpisode !== undefined) updatePayload.first_episode = input.firstEpisode;
    if (input.lastEpisode !== undefined) updatePayload.last_episode = input.lastEpisode;

    const { data, error } = await supabaseClient
      .from("codex_entries")
      .update(updatePayload)
      .eq("id", entryId)
      .eq("work_id", workId)
      .select("*")
      .maybeSingle();

    if (error) {
      throw createRepositoryError(
        "CODEX_UPDATE_FAILED",
        "설정을 수정하지 못했습니다.",
        error,
      );
    }

    if (!data) {
      throw new RepositoryError(
        "CODEX_UPDATE_NOT_FOUND",
        "설정을 찾을 수 없습니다.",
      );
    }

    const parsed = codexEntryRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "CODEX_UPDATE_PARSE_FAILED",
        "설정 수정 응답 파싱에 실패했습니다.",
      );
    }

    return mapCodexEntryRecord(parsed.data);
  },

  async deleteCodexEntryForWork(supabaseClient, workId, entryId) {
    const { error } = await supabaseClient
      .from("codex_entries")
      .delete()
      .eq("id", entryId)
      .eq("work_id", workId);

    if (error) {
      throw createRepositoryError(
        "CODEX_DELETE_FAILED",
        "설정을 삭제하지 못했습니다.",
        error,
      );
    }
  },

  async searchCodexEntriesByKeyword(supabaseClient, workId, query, filters) {
    const trimmed = query.trim();
    if (trimmed.length === 0) {
      return [];
    }

    const { data, error } = await supabaseClient.rpc(
      "search_codex_entries_for_work",
      {
        input_work_id: workId,
        input_query: trimmed,
        input_category: filters?.category ?? null,
        input_status: filters?.status ?? null,
        input_sort_key: filters?.sort?.key ?? "name",
        input_sort_ascending: filters?.sort?.ascending ?? true,
        input_limit: DEFAULT_CODEX_SEARCH_LIMIT,
      },
    );

    if (error) {
      throw createRepositoryError(
        "CODEX_SEARCH_QUERY_FAILED",
        "설정 검색에 실패했습니다.",
        error,
      );
    }

    const parsed = codexEntryRecordSchema.array().safeParse(data ?? []);
    if (!parsed.success) {
      throw new RepositoryError(
        "CODEX_SEARCH_PARSE_FAILED",
        "설정 검색 응답 파싱에 실패했습니다.",
      );
    }

    return parsed.data.map(mapCodexEntryRecord);
  },
};
