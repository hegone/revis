import type { PostgrestError } from "@supabase/supabase-js";
import { z } from "zod";
import {
  episodeVersionMetadataRecordSchema,
  episodeVersionSnapshotRecordSchema,
  episodeVersionTriggerSchema,
  type EpisodeVersionMetadata,
  type EpisodeVersionSnapshot,
  type EpisodeVersionTrigger,
} from "@/core/types/episode-version";
import { logger } from "@/core/utils/logger";
import { RepositoryError } from "@/features/works/data/repository-error";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof import("@/core/db/supabase/server").createServerSupabaseClient>
>;

const episodeVersionNoRecordSchema = z.object({
  version_no: z.number().int().positive(),
});

function mapTriggerOrNull(rawTrigger: string | null): EpisodeVersionTrigger | null {
  if (!rawTrigger) {
    return null;
  }

  const parsed = episodeVersionTriggerSchema.safeParse(rawTrigger);
  if (!parsed.success) {
    logger.warn("episode_versions_repository.unknown_trigger", { rawTrigger });
    return null;
  }
  return parsed.data;
}

function mapEpisodeVersionMetadata(
  record: z.infer<typeof episodeVersionMetadataRecordSchema>,
): EpisodeVersionMetadata {
  return {
    id: record.id,
    episodeId: record.episode_id,
    versionNo: record.version_no,
    charCount: record.char_count,
    trigger: mapTriggerOrNull(record.trigger),
    createdAt: record.created_at,
  };
}

function mapEpisodeVersionSnapshot(
  record: z.infer<typeof episodeVersionSnapshotRecordSchema>,
): EpisodeVersionSnapshot {
  return {
    id: record.id,
    episodeId: record.episode_id,
    versionNo: record.version_no,
    contentJson: record.content_json,
    contentText: record.content_text,
    charCount: record.char_count,
    trigger: mapTriggerOrNull(record.trigger),
    createdAt: record.created_at,
  };
}

function createRepositoryError(
  code: string,
  message: string,
  postgrestError: PostgrestError | null,
): RepositoryError {
  return new RepositoryError(code, message, postgrestError?.code, {
    hint: postgrestError?.hint ?? undefined,
    details: postgrestError?.details ?? undefined,
  });
}

async function trimEpisodeVersionsToLimit(
  supabaseClient: ServerSupabaseClient,
  input: { episodeId: string; limit: number },
): Promise<void> {
  const { count, error } = await supabaseClient
    .from("episode_versions")
    .select("id", { count: "exact", head: true })
    .eq("episode_id", input.episodeId);

  if (error) {
    throw createRepositoryError(
      "EPISODE_VERSION_TRIM_COUNT_FAILED",
      "회차 스냅샷 보관 정책을 확인하지 못했습니다.",
      error,
    );
  }

  const total = count ?? 0;
  if (total <= input.limit) {
    return;
  }

  let remainingToDelete = total - input.limit;

  const deleteOldestByTrigger = async (trigger: string | null) => {
    const pageSize = 100;

    while (remainingToDelete > 0) {
      let query = supabaseClient
        .from("episode_versions")
        .select("id")
        .eq("episode_id", input.episodeId)
        .order("created_at", { ascending: true })
        .limit(Math.min(pageSize, remainingToDelete));

      if (trigger !== null) {
        query = query.eq("trigger", trigger);
      } else {
        query = query.is("trigger", null);
      }

      const { data, error: listError } = await query;

      if (listError) {
        throw createRepositoryError(
          "EPISODE_VERSION_TRIM_FAILED",
          "회차 스냅샷 보관 정책 적용에 실패했습니다.",
          listError,
        );
      }

      const ids = (data ?? []).map((row) => row.id).filter(Boolean);
      if (ids.length === 0) {
        return;
      }

      const deleteResult = await supabaseClient
        .from("episode_versions")
        .delete()
        .in("id", ids);

      if (deleteResult.error) {
        throw createRepositoryError(
          "EPISODE_VERSION_TRIM_DELETE_FAILED",
          "회차 스냅샷 삭제에 실패했습니다.",
          deleteResult.error,
        );
      }

      remainingToDelete -= ids.length;
    }
  };

  await deleteOldestByTrigger("autosave");
  // Legacy snapshots may still use "auto"; trim them before nullable trigger rows.
  await deleteOldestByTrigger("auto");
  await deleteOldestByTrigger(null);
}

/**
 * Represents data-layer operations for episode version snapshots.
 */
export interface EpisodeVersionsRepository {
  listEpisodeVersionMetadataForEpisode: (
    supabaseClient: ServerSupabaseClient,
    input: { episodeId: string },
  ) => Promise<EpisodeVersionMetadata[]>;
  createSnapshotForEpisode: (
    supabaseClient: ServerSupabaseClient,
    input: {
      episodeId: string;
      contentJson: unknown;
      contentText: string;
      charCount: number;
      trigger: EpisodeVersionTrigger;
    },
  ) => Promise<EpisodeVersionMetadata>;
  getEpisodeVersionSnapshotByNo: (
    supabaseClient: ServerSupabaseClient,
    input: { episodeId: string; versionNo: number },
  ) => Promise<EpisodeVersionSnapshot | null>;
}

/**
 * Provides repository methods for episode_versions CRUD.
 */
export const episodeVersionsRepository: EpisodeVersionsRepository = {
  async listEpisodeVersionMetadataForEpisode(supabaseClient, { episodeId }) {
    const { data, error } = await supabaseClient
      .from("episode_versions")
      .select("id, episode_id, version_no, char_count, trigger, created_at")
      .eq("episode_id", episodeId)
      .order("version_no", { ascending: false });

    if (error) {
      throw createRepositoryError(
        "EPISODE_VERSION_LIST_FAILED",
        "회차 버전 목록을 조회하지 못했습니다.",
        error,
      );
    }

    const parsed = episodeVersionMetadataRecordSchema.array().safeParse(data ?? []);
    if (!parsed.success) {
      throw new RepositoryError(
        "EPISODE_VERSION_LIST_PARSE_FAILED",
        "회차 버전 목록 응답 파싱에 실패했습니다.",
      );
    }

    return parsed.data.map(mapEpisodeVersionMetadata);
  },

  async createSnapshotForEpisode(
    supabaseClient,
    { episodeId, contentJson, contentText, charCount, trigger },
  ) {
    const maxAttempts = 5;
    let attempt = 0;

    while (attempt < maxAttempts) {
      attempt += 1;

      const { data: lastData, error: lastError } = await supabaseClient
        .from("episode_versions")
        .select("version_no")
        .eq("episode_id", episodeId)
        .order("version_no", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (lastError) {
        throw createRepositoryError(
          "EPISODE_VERSION_NEXT_NO_FAILED",
          "회차 버전 번호를 계산하지 못했습니다.",
          lastError,
        );
      }

      const lastParsed = lastData
        ? episodeVersionNoRecordSchema.safeParse(lastData)
        : { success: true as const, data: { version_no: 0 } };
      if (!lastParsed.success) {
        throw new RepositoryError(
          "EPISODE_VERSION_NEXT_NO_PARSE_FAILED",
          "회차 버전 번호 응답 파싱에 실패했습니다.",
        );
      }

      const nextVersionNo = lastParsed.data.version_no + 1;

      const { data, error } = await supabaseClient
        .from("episode_versions")
        .insert({
          episode_id: episodeId,
          version_no: nextVersionNo,
          content_json: contentJson,
          content_text: contentText,
          char_count: charCount,
          trigger,
        })
        .select("id, episode_id, version_no, char_count, trigger, created_at")
        .single();

      if (error) {
        if (error.code === "23505" && attempt < maxAttempts) {
          continue;
        }

        throw createRepositoryError(
          "EPISODE_VERSION_CREATE_FAILED",
          "회차 버전을 생성하지 못했습니다.",
          error,
        );
      }

      const parsed = episodeVersionMetadataRecordSchema.safeParse(data);
      if (!parsed.success) {
        throw new RepositoryError(
          "EPISODE_VERSION_CREATE_PARSE_FAILED",
          "생성된 회차 버전 응답 파싱에 실패했습니다.",
        );
      }

      await trimEpisodeVersionsToLimit(supabaseClient, { episodeId, limit: 50 });
      return mapEpisodeVersionMetadata(parsed.data);
    }

    throw new RepositoryError(
      "EPISODE_VERSION_CREATE_RETRY_EXCEEDED",
      "회차 버전 생성 재시도 한도를 초과했습니다.",
    );
  },

  async getEpisodeVersionSnapshotByNo(supabaseClient, { episodeId, versionNo }) {
    const { data, error } = await supabaseClient
      .from("episode_versions")
      .select("*")
      .eq("episode_id", episodeId)
      .eq("version_no", versionNo)
      .maybeSingle();

    if (error) {
      throw createRepositoryError(
        "EPISODE_VERSION_QUERY_FAILED",
        "회차 버전을 조회하지 못했습니다.",
        error,
      );
    }

    if (!data) {
      return null;
    }

    const parsed = episodeVersionSnapshotRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "EPISODE_VERSION_PARSE_FAILED",
        "회차 버전 응답 파싱에 실패했습니다.",
      );
    }

    return mapEpisodeVersionSnapshot(parsed.data);
  },
};
