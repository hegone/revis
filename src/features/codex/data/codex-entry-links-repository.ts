import { z } from "zod";
import type { CodexEntryLink, EntryLinkSource } from "@/core/types/codex";
import { codexEntryLinkRecordSchema } from "@/core/types/codex";
import { createRepositoryError } from "@/core/db/create-repository-error";
import { RepositoryError } from "@/core/db/repository-error";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof import("@/core/db/supabase/server").createServerSupabaseClient>
>;

function mapEntryLinkRecord(
  record: z.infer<typeof codexEntryLinkRecordSchema>,
): CodexEntryLink {
  return {
    id: record.id,
    workId: record.work_id,
    fromEntryId: record.from_entry_id,
    toEntryId: record.to_entry_id,
    linkType: record.link_type,
    description: record.description,
    startEpisode: record.start_episode,
    endEpisode: record.end_episode,
    source: record.source,
    suggestionId: record.suggestion_id,
    createdAt: record.created_at,
    updatedAt: record.updated_at,
  };
}

export interface CodexEntryLinksRepository {
  getByIdForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    linkId: string,
  ) => Promise<CodexEntryLink | null>;
  listForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
  ) => Promise<CodexEntryLink[]>;
  listForEntry: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    entryId: string,
  ) => Promise<CodexEntryLink[]>;
  createForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    input: {
      fromEntryId: string;
      toEntryId: string;
      linkType: string;
      description?: string;
      startEpisode?: number;
      endEpisode?: number;
      source: EntryLinkSource;
      suggestionId?: string;
    },
  ) => Promise<CodexEntryLink>;
  updateForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    linkId: string,
    input: {
      linkType?: string;
      description?: string;
      startEpisode?: number | null;
      endEpisode?: number | null;
    },
  ) => Promise<CodexEntryLink | null>;
  deleteForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    linkId: string,
  ) => Promise<boolean>;
}

export const codexEntryLinksRepository: CodexEntryLinksRepository = {
  async getByIdForWork(supabaseClient, workId, linkId) {
    const { data, error } = await supabaseClient
      .from("codex_entry_links")
      .select("*")
      .eq("id", linkId)
      .eq("work_id", workId)
      .maybeSingle();

    if (error) {
      throw createRepositoryError(
        "ENTRY_LINKS_GET_FAILED",
        "연결을 조회하지 못했습니다.",
        error,
      );
    }

    if (!data) return null;

    const parsed = codexEntryLinkRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "ENTRY_LINKS_GET_PARSE_FAILED",
        "연결 조회 응답 파싱에 실패했습니다.",
      );
    }

    return mapEntryLinkRecord(parsed.data);
  },

  async listForWork(supabaseClient, workId) {
    const { data, error } = await supabaseClient
      .from("codex_entry_links")
      .select("*")
      .eq("work_id", workId)
      .order("created_at", { ascending: false });

    if (error) {
      throw createRepositoryError(
        "ENTRY_LINKS_LIST_FAILED",
        "연결 목록을 조회하지 못했습니다.",
        error,
      );
    }

    const parsed = codexEntryLinkRecordSchema.array().safeParse(data ?? []);
    if (!parsed.success) {
      throw new RepositoryError(
        "ENTRY_LINKS_LIST_PARSE_FAILED",
        "연결 목록 응답 파싱에 실패했습니다.",
      );
    }

    return parsed.data.map(mapEntryLinkRecord);
  },

  async listForEntry(supabaseClient, workId, entryId) {
    const { data, error } = await supabaseClient
      .from("codex_entry_links")
      .select("*")
      .eq("work_id", workId)
      .or(`from_entry_id.eq.${entryId},to_entry_id.eq.${entryId}`)
      .order("created_at", { ascending: false });

    if (error) {
      throw createRepositoryError(
        "ENTRY_LINKS_ENTRY_LIST_FAILED",
        "항목 연결을 조회하지 못했습니다.",
        error,
      );
    }

    const parsed = codexEntryLinkRecordSchema.array().safeParse(data ?? []);
    if (!parsed.success) {
      throw new RepositoryError(
        "ENTRY_LINKS_ENTRY_LIST_PARSE_FAILED",
        "항목 연결 응답 파싱에 실패했습니다.",
      );
    }

    return parsed.data.map(mapEntryLinkRecord);
  },

  async createForWork(supabaseClient, workId, input) {
    const { data, error } = await supabaseClient
      .from("codex_entry_links")
      .insert({
        work_id: workId,
        from_entry_id: input.fromEntryId,
        to_entry_id: input.toEntryId,
        link_type: input.linkType,
        description: input.description ?? null,
        start_episode: input.startEpisode ?? null,
        end_episode: input.endEpisode ?? null,
        source: input.source,
        suggestion_id: input.suggestionId ?? null,
      })
      .select("*")
      .single();

    if (error) {
      throw createRepositoryError(
        "ENTRY_LINKS_CREATE_FAILED",
        "연결을 생성하지 못했습니다.",
        error,
      );
    }

    const parsed = codexEntryLinkRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "ENTRY_LINKS_CREATE_PARSE_FAILED",
        "연결 생성 응답 파싱에 실패했습니다.",
      );
    }

    return mapEntryLinkRecord(parsed.data);
  },

  async updateForWork(supabaseClient, workId, linkId, input) {
    const updatePayload: Record<string, unknown> = {};
    if (input.linkType !== undefined) updatePayload.link_type = input.linkType;
    if (input.description !== undefined) updatePayload.description = input.description;
    if (input.startEpisode !== undefined) updatePayload.start_episode = input.startEpisode;
    if (input.endEpisode !== undefined) updatePayload.end_episode = input.endEpisode;

    const { data, error } = await supabaseClient
      .from("codex_entry_links")
      .update(updatePayload)
      .eq("id", linkId)
      .eq("work_id", workId)
      .select("*")
      .maybeSingle();

    if (error) {
      throw createRepositoryError(
        "ENTRY_LINKS_UPDATE_FAILED",
        "연결을 수정하지 못했습니다.",
        error,
      );
    }

    if (!data) return null;

    const parsed = codexEntryLinkRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "ENTRY_LINKS_UPDATE_PARSE_FAILED",
        "연결 수정 응답 파싱에 실패했습니다.",
      );
    }

    return mapEntryLinkRecord(parsed.data);
  },

  async deleteForWork(supabaseClient, workId, linkId) {
    const { data, error } = await supabaseClient
      .from("codex_entry_links")
      .delete()
      .eq("id", linkId)
      .eq("work_id", workId)
      .select("id")
      .maybeSingle();

    if (error) {
      throw createRepositoryError(
        "ENTRY_LINKS_DELETE_FAILED",
        "연결을 삭제하지 못했습니다.",
        error,
      );
    }

    return Boolean(data?.id);
  },
};
