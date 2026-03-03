/**
 * @deprecated This entire module is deprecated. Use `codex-entry-links-repository.ts` instead.
 * Retained only for potential data migration scripts. Will be removed after
 * `character_relations` table is dropped.
 */
import { z } from "zod";
import type { CharacterRelation } from "@/core/types/codex";
import { characterRelationRecordSchema } from "@/core/types/codex";
import { createRepositoryError } from "@/core/db/create-repository-error";
import { RepositoryError } from "@/core/db/repository-error";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof import("@/core/db/supabase/server").createServerSupabaseClient>
>;

function mapCharacterRelationRecord(
  record: z.infer<typeof characterRelationRecordSchema>,
): CharacterRelation {
  return {
    id: record.id,
    workId: record.work_id,
    characterAId: record.character_a_id,
    characterBId: record.character_b_id,
    relationType: record.relation_type,
    description: record.description,
    startEpisode: record.start_episode,
    endEpisode: record.end_episode,
    createdAt: record.created_at,
    updatedAt: record.updated_at,
  };
}

/**
 * Represents data-layer operations for character relations.
 */
export interface CharacterRelationsRepository {
  getRelationByIdForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    relationId: string,
  ) => Promise<CharacterRelation | null>;
  listRelationsForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
  ) => Promise<CharacterRelation[]>;
  listRelationsForCharacter: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    characterId: string,
  ) => Promise<CharacterRelation[]>;
  createRelationForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    input: {
      characterAId: string;
      characterBId: string;
      relationType: string;
      description?: string;
      startEpisode?: number;
      endEpisode?: number;
    },
  ) => Promise<CharacterRelation>;
  updateRelationForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    relationId: string,
    input: {
      relationType?: string;
      description?: string;
      startEpisode?: number | null;
      endEpisode?: number | null;
    },
  ) => Promise<CharacterRelation | null>;
  deleteRelationForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    relationId: string,
  ) => Promise<boolean>;
}

/**
 * Provides repository methods for character relation CRUD.
 */
export const characterRelationsRepository: CharacterRelationsRepository = {
  async getRelationByIdForWork(supabaseClient, workId, relationId) {
    const { data, error } = await supabaseClient
      .from("character_relations")
      .select("*")
      .eq("id", relationId)
      .eq("work_id", workId)
      .maybeSingle();

    if (error) {
      throw createRepositoryError(
        "CODEX_RELATIONS_GET_FAILED",
        "관계를 조회하지 못했습니다.",
        error,
      );
    }

    if (!data) {
      return null;
    }

    const parsed = characterRelationRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "CODEX_RELATIONS_GET_PARSE_FAILED",
        "관계 조회 응답 파싱에 실패했습니다.",
      );
    }

    return mapCharacterRelationRecord(parsed.data);
  },

  async listRelationsForWork(supabaseClient, workId) {
    const { data, error } = await supabaseClient
      .from("character_relations")
      .select("*")
      .eq("work_id", workId)
      .order("created_at", { ascending: false });

    if (error) {
      throw createRepositoryError(
        "CODEX_RELATIONS_LIST_FAILED",
        "관계 목록을 조회하지 못했습니다.",
        error,
      );
    }

    const parsed = characterRelationRecordSchema.array().safeParse(data ?? []);
    if (!parsed.success) {
      throw new RepositoryError(
        "CODEX_RELATIONS_LIST_PARSE_FAILED",
        "관계 목록 응답 파싱에 실패했습니다.",
      );
    }

    return parsed.data.map(mapCharacterRelationRecord);
  },

  async listRelationsForCharacter(supabaseClient, workId, characterId) {
    const { data, error } = await supabaseClient
      .from("character_relations")
      .select("*")
      .eq("work_id", workId)
      .or(`character_a_id.eq.${characterId},character_b_id.eq.${characterId}`)
      .order("created_at", { ascending: false });

    if (error) {
      throw createRepositoryError(
        "CODEX_RELATIONS_CHARACTER_LIST_FAILED",
        "캐릭터 관계를 조회하지 못했습니다.",
        error,
      );
    }

    const parsed = characterRelationRecordSchema.array().safeParse(data ?? []);
    if (!parsed.success) {
      throw new RepositoryError(
        "CODEX_RELATIONS_CHARACTER_LIST_PARSE_FAILED",
        "캐릭터 관계 응답 파싱에 실패했습니다.",
      );
    }

    return parsed.data.map(mapCharacterRelationRecord);
  },

  async createRelationForWork(supabaseClient, workId, input) {
    const { data, error } = await supabaseClient
      .from("character_relations")
      .insert({
        work_id: workId,
        character_a_id: input.characterAId,
        character_b_id: input.characterBId,
        relation_type: input.relationType,
        description: input.description ?? null,
        start_episode: input.startEpisode ?? null,
        end_episode: input.endEpisode ?? null,
      })
      .select("*")
      .single();

    if (error) {
      throw createRepositoryError(
        "CODEX_RELATIONS_CREATE_FAILED",
        "관계를 생성하지 못했습니다.",
        error,
      );
    }

    const parsed = characterRelationRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "CODEX_RELATIONS_CREATE_PARSE_FAILED",
        "관계 생성 응답 파싱에 실패했습니다.",
      );
    }

    return mapCharacterRelationRecord(parsed.data);
  },

  async updateRelationForWork(supabaseClient, workId, relationId, input) {
    const updatePayload: Record<string, unknown> = {};
    if (input.relationType !== undefined) updatePayload.relation_type = input.relationType;
    if (input.description !== undefined) updatePayload.description = input.description;
    if (input.startEpisode !== undefined) updatePayload.start_episode = input.startEpisode;
    if (input.endEpisode !== undefined) updatePayload.end_episode = input.endEpisode;

    const { data, error } = await supabaseClient
      .from("character_relations")
      .update(updatePayload)
      .eq("id", relationId)
      .eq("work_id", workId)
      .select("*")
      .maybeSingle();

    if (error) {
      throw createRepositoryError(
        "CODEX_RELATIONS_UPDATE_FAILED",
        "관계를 수정하지 못했습니다.",
        error,
      );
    }

    if (!data) {
      return null;
    }

    const parsed = characterRelationRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "CODEX_RELATIONS_UPDATE_PARSE_FAILED",
        "관계 수정 응답 파싱에 실패했습니다.",
      );
    }

    return mapCharacterRelationRecord(parsed.data);
  },

  async deleteRelationForWork(supabaseClient, workId, relationId) {
    const { data, error } = await supabaseClient
      .from("character_relations")
      .delete()
      .eq("id", relationId)
      .eq("work_id", workId)
      .select("id")
      .maybeSingle();

    if (error) {
      throw createRepositoryError(
        "CODEX_RELATIONS_DELETE_FAILED",
        "관계를 삭제하지 못했습니다.",
        error,
      );
    }

    return Boolean(data?.id);
  },
};
