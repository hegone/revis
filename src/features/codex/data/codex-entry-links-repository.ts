import { z } from "zod";
import type {
  CodexEntryLink,
  CodexEntryLinkWithDetails,
  EntryLinkSource,
  RelationshipPreset,
} from "@/core/types/codex";
import { codexCategorySchema, codexEntryLinkRecordSchema, relationshipPresetRecordSchema } from "@/core/types/codex";
import { createRepositoryError } from "@/core/db/create-repository-error";
import { RepositoryError } from "@/core/db/repository-error";

const joinedEntrySchema = z.object({
  id: z.string().uuid(),
  name: z.string(),
  category: codexCategorySchema,
});

type ServerSupabaseClient = Awaited<
  ReturnType<typeof import("@/core/db/supabase/server").createServerSupabaseClient>
>;

function mapEntryLinkRecord(
  record: z.infer<typeof codexEntryLinkRecordSchema>,
): CodexEntryLink {
  return {
    id: record.id,
    workId: record.work_id,
    presetId: record.preset_id,
    fromEntryId: record.from_entry_id,
    toEntryId: record.to_entry_id,
    meta: record.meta,
    note: record.note,
    startEpisode: record.start_episode,
    endEpisode: record.end_episode,
    source: record.source,
    suggestionId: record.suggestion_id,
    createdAt: record.created_at,
    updatedAt: record.updated_at,
  };
}

function mapPresetRecord(
  record: z.infer<typeof relationshipPresetRecordSchema>,
): RelationshipPreset {
  return {
    id: record.id,
    slug: record.slug,
    sourceCategory: record.source_category,
    targetCategory: record.target_category,
    label: record.label,
    reverseLabel: record.reverse_label,
    metaSchema: record.meta_schema,
    sortOrder: record.sort_order,
    isActive: record.is_active,
    createdAt: record.created_at,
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
  listForEntryWithDetails: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    entryId: string,
  ) => Promise<CodexEntryLinkWithDetails[]>;
  createForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    input: {
      fromEntryId: string;
      toEntryId: string;
      presetId: string;
      meta?: Record<string, unknown>;
      note?: string;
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
      presetId?: string;
      meta?: Record<string, unknown>;
      note?: string | null;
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

  async listForEntryWithDetails(supabaseClient, workId, entryId) {
    const { data, error } = await supabaseClient
      .from("codex_entry_links")
      .select(`
        *,
        preset:relationship_presets(*),
        from_entry:codex_entries!codex_entry_links_from_entry_id_fkey(id, name, category),
        to_entry:codex_entries!codex_entry_links_to_entry_id_fkey(id, name, category)
      `)
      .eq("work_id", workId)
      .or(`from_entry_id.eq.${entryId},to_entry_id.eq.${entryId}`)
      .order("created_at", { ascending: false });

    if (error) {
      throw createRepositoryError(
        "ENTRY_LINKS_DETAILS_LIST_FAILED",
        "항목 연결 상세를 조회하지 못했습니다.",
        error,
      );
    }

    return (data ?? []).map((row) => {
      const linkParsed = codexEntryLinkRecordSchema.safeParse(row);
      if (!linkParsed.success) {
        throw new RepositoryError(
          "ENTRY_LINKS_DETAILS_PARSE_FAILED",
          "항목 연결 상세 파싱에 실패했습니다.",
        );
      }

      const presetParsed = relationshipPresetRecordSchema.safeParse(
        (row as Record<string, unknown>).preset,
      );
      if (!presetParsed.success) {
        throw new RepositoryError(
          "ENTRY_LINKS_PRESET_PARSE_FAILED",
          "프리셋 파싱에 실패했습니다.",
        );
      }

      const fromEntryParsed = joinedEntrySchema.safeParse(
        (row as Record<string, unknown>).from_entry,
      );
      if (!fromEntryParsed.success) {
        throw new RepositoryError(
          "ENTRY_LINKS_FROM_ENTRY_PARSE_FAILED",
          "시작 항목 파싱에 실패했습니다.",
        );
      }

      const toEntryParsed = joinedEntrySchema.safeParse(
        (row as Record<string, unknown>).to_entry,
      );
      if (!toEntryParsed.success) {
        throw new RepositoryError(
          "ENTRY_LINKS_TO_ENTRY_PARSE_FAILED",
          "대상 항목 파싱에 실패했습니다.",
        );
      }

      return {
        ...mapEntryLinkRecord(linkParsed.data),
        preset: mapPresetRecord(presetParsed.data),
        fromEntry: fromEntryParsed.data,
        toEntry: toEntryParsed.data,
      };
    });
  },

  async createForWork(supabaseClient, workId, input) {
    const { data, error } = await supabaseClient
      .from("codex_entry_links")
      .insert({
        work_id: workId,
        from_entry_id: input.fromEntryId,
        to_entry_id: input.toEntryId,
        preset_id: input.presetId,
        meta: input.meta ?? {},
        note: input.note ?? null,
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
    if (input.presetId !== undefined) updatePayload.preset_id = input.presetId;
    if (input.meta !== undefined) updatePayload.meta = input.meta;
    if (input.note !== undefined) updatePayload.note = input.note;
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
