import type { PostgrestError } from "@supabase/supabase-js";
import { z } from "zod";
import type {
  CreateEpisodeInput,
  Episode,
  EpisodeSummary,
  EpisodeStatus,
  EpisodeStatusBreakdown,
  UpdateEpisodeInput,
} from "@/core/types/episode";
import { episodeRecordSchema, episodeSummaryRecordSchema } from "@/core/types/episode";
import { RepositoryError } from "@/features/works/data/repository-error";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof import("@/core/db/supabase/server").createServerSupabaseClient>
>;

const EPISODE_SELECT_COLUMNS =
  "id, work_id, episode_number, episode_type, title, content_json, content_text, char_count, char_count_with_spaces, status, writing_time_seconds, version, last_snapshot_at, created_at, updated_at";
const EPISODE_SUMMARY_SELECT_COLUMNS =
  "id, work_id, episode_number, episode_type, title, char_count, char_count_with_spaces, status, writing_time_seconds, version, last_snapshot_at, created_at, updated_at";

const episodeStatsRecordSchema = z.object({
  work_id: z.string().uuid(),
  episode_count: z.number().int().nonnegative(),
  char_count: z.number().int().nonnegative(),
});

const episodeStatusBreakdownRecordSchema = z.object({
  work_id: z.string().uuid(),
  status: z.string(),
  episode_count: z.number().int().nonnegative(),
});

const autosaveEpisodeRpcResultSchema = z.discriminatedUnion("result_code", [
  z.object({
    result_code: z.literal("saved"),
    saved_at: z.string(),
    version: z.number().int().positive(),
  }),
  z.object({
    result_code: z.literal("work_not_found"),
    saved_at: z.null(),
    version: z.null(),
  }),
  z.object({
    result_code: z.literal("episode_not_found"),
    saved_at: z.null(),
    version: z.null(),
  }),
  z.object({
    result_code: z.literal("concurrent_update"),
    saved_at: z.null(),
    version: z.null(),
  }),
]);

function mapEpisodeRecord(record: z.infer<typeof episodeRecordSchema>): Episode {
  return {
    id: record.id,
    workId: record.work_id,
    episodeNumber: record.episode_number,
    episodeType: record.episode_type,
    title: record.title,
    contentJson: record.content_json,
    contentText: record.content_text,
    charCount: record.char_count,
    charCountWithSpaces: record.char_count_with_spaces,
    status: record.status,
    writingTimeSeconds: record.writing_time_seconds,
    version: record.version,
    lastSnapshotAt: record.last_snapshot_at,
    createdAt: record.created_at,
    updatedAt: record.updated_at,
  };
}

function mapEpisodeSummaryRecord(
  record: z.infer<typeof episodeSummaryRecordSchema>,
): EpisodeSummary {
  return {
    id: record.id,
    workId: record.work_id,
    episodeNumber: record.episode_number,
    episodeType: record.episode_type,
    title: record.title,
    charCount: record.char_count,
    charCountWithSpaces: record.char_count_with_spaces,
    status: record.status,
    writingTimeSeconds: record.writing_time_seconds,
    version: record.version,
    lastSnapshotAt: record.last_snapshot_at,
    createdAt: record.created_at,
    updatedAt: record.updated_at,
  };
}

function createRepositoryError(
  code: string,
  message: string,
  postgrestError: PostgrestError | null,
): RepositoryError {
  if (
    postgrestError?.code === "P0001" &&
    postgrestError.message.includes("work_archived")
  ) {
    return new RepositoryError(
      "WORK_ARCHIVED",
      "보관된 작품에는 회차를 변경할 수 없습니다.",
      postgrestError.code,
      {
        hint: postgrestError.hint ?? undefined,
        details: postgrestError.details ?? undefined,
      },
    );
  }

  return new RepositoryError(code, message, postgrestError?.code, {
    hint: postgrestError?.hint ?? undefined,
    details: postgrestError?.details ?? undefined,
  });
}

/**
 * Represents data-layer operations for episodes.
 */
export interface WorkEpisodeStats {
  workId: string;
  episodeCount: number;
  charCount: number;
}

export type AutosaveEpisodeForWorkResult =
  | {
    outcome: "saved";
    savedAt: string;
    version: number;
  }
  | {
    outcome: "work_not_found" | "episode_not_found" | "concurrent_update";
  };

export interface EpisodesRepository {
  getEpisodeStatsByWorkIds: (
    supabaseClient: ServerSupabaseClient,
    workIds: string[],
  ) => Promise<WorkEpisodeStats[]>;
  listEpisodesByWorkForUser: (
    supabaseClient: ServerSupabaseClient,
    input: { workId: string },
  ) => Promise<Episode[]>;
  listEpisodeSummariesByWorkForUser: (
    supabaseClient: ServerSupabaseClient,
    input: { workId: string },
  ) => Promise<EpisodeSummary[]>;
  getEpisodeByIdForWork: (
    supabaseClient: ServerSupabaseClient,
    input: { workId: string; episodeId: string },
  ) => Promise<Episode | null>;
  autosaveEpisodeForWork: (
    supabaseClient: ServerSupabaseClient,
    input: {
      workId: string;
      episodeId: string;
      contentJson: unknown;
      contentText: string;
      charCount: number;
      charCountWithSpaces: number;
      writingTimeDeltaSeconds: number;
      clientVersion: number;
    },
  ) => Promise<AutosaveEpisodeForWorkResult>;
  createEpisodeForWork: (
    supabaseClient: ServerSupabaseClient,
    input: CreateEpisodeInput,
  ) => Promise<Episode>;
  updateEpisodeForWork: (
    supabaseClient: ServerSupabaseClient,
    input: UpdateEpisodeInput,
  ) => Promise<Episode | null>;
  deleteEpisodeForWork: (
    supabaseClient: ServerSupabaseClient,
    input: { workId: string; episodeId: string },
  ) => Promise<EpisodeSummary[] | null>;
  updateEpisodeStatusForWork: (
    supabaseClient: ServerSupabaseClient,
    input: {
      workId: string;
      episodeId: string;
      status: EpisodeStatus;
      expectedCurrentStatus: EpisodeStatus;
    },
  ) => Promise<Episode | null>;
  getEpisodeStatusBreakdownByWorkIds: (
    supabaseClient: ServerSupabaseClient,
    workIds: string[],
  ) => Promise<Map<string, EpisodeStatusBreakdown>>;
  reorderEpisodesByIdsForWork: (
    supabaseClient: ServerSupabaseClient,
    input: { workId: string; episodeIds: string[] },
  ) => Promise<Episode[]>;
  restoreEpisodeFromVersionForWork: (
    supabaseClient: ServerSupabaseClient,
    input: {
      workId: string;
      episodeId: string;
      contentJson: unknown;
      contentText: string;
      charCount: number;
      charCountWithSpaces: number;
      version: number;
      expectedCurrentVersion: number;
    },
  ) => Promise<Episode | null>;
}

/**
 * Provides repository methods for episodes CRUD.
 */
export const episodesRepository: EpisodesRepository = {
  async getEpisodeStatsByWorkIds(supabaseClient, workIds) {
    if (workIds.length === 0) return [];

    const { data, error } = await supabaseClient.rpc(
      "get_episode_stats_by_work_ids",
      {
        input_work_ids: workIds,
      },
    );

    if (error) {
      throw createRepositoryError(
        "EPISODES_STATS_QUERY_FAILED",
        "회차 통계를 조회하지 못했습니다.",
        error,
      );
    }

    const parsed = episodeStatsRecordSchema.array().safeParse(data ?? []);
    if (!parsed.success) {
      throw new RepositoryError(
        "EPISODES_STATS_PARSE_FAILED",
        "회차 통계 응답 파싱에 실패했습니다.",
      );
    }

    const statsMap = new Map(
      parsed.data.map((row) => [
        row.work_id,
        { episodeCount: row.episode_count, charCount: row.char_count },
      ]),
    );

    return workIds.map((workId) => {
      const stats = statsMap.get(workId);
      return {
        workId,
        episodeCount: stats?.episodeCount ?? 0,
        charCount: stats?.charCount ?? 0,
      };
    });
  },

  async getEpisodeStatusBreakdownByWorkIds(supabaseClient, workIds) {
    if (workIds.length === 0) return new Map();

    const { data, error } = await supabaseClient.rpc(
      "get_episode_status_breakdown_by_work_ids",
      { input_work_ids: workIds },
    );

    if (error) {
      throw createRepositoryError(
        "EPISODES_STATUS_BREAKDOWN_QUERY_FAILED",
        "회차 상태 분포를 조회하지 못했습니다.",
        error,
      );
    }

    const parsed = episodeStatusBreakdownRecordSchema.array().safeParse(data ?? []);
    if (!parsed.success) {
      throw new RepositoryError(
        "EPISODES_STATUS_BREAKDOWN_PARSE_FAILED",
        "회차 상태 분포 응답 파싱에 실패했습니다.",
      );
    }

    const breakdownMap = new Map<string, EpisodeStatusBreakdown>();

    for (const workId of workIds) {
      breakdownMap.set(workId, {
        draft: 0,
        reviewing: 0,
        proofread: 0,
        ready: 0,
        published: 0,
      });
    }

    for (const row of parsed.data) {
      const breakdown = breakdownMap.get(row.work_id);
      if (breakdown && row.status in breakdown) {
        breakdown[row.status as keyof EpisodeStatusBreakdown] = row.episode_count;
      }
    }

    return breakdownMap;
  },

  async listEpisodesByWorkForUser(supabaseClient, { workId }) {
    const { data, error } = await supabaseClient
      .from("episodes")
      .select(EPISODE_SELECT_COLUMNS)
      .eq("work_id", workId)
      .order("episode_number", { ascending: true })
      .order("id", { ascending: true });

    if (error) {
      throw createRepositoryError(
        "EPISODES_LIST_QUERY_FAILED",
        "회차 목록을 조회하지 못했습니다.",
        error,
      );
    }

    const parsed = episodeRecordSchema.array().safeParse(data ?? []);
    if (!parsed.success) {
      throw new RepositoryError(
        "EPISODES_LIST_PARSE_FAILED",
        "회차 목록 응답 파싱에 실패했습니다.",
      );
    }

    return parsed.data.map(mapEpisodeRecord);
  },

  async listEpisodeSummariesByWorkForUser(supabaseClient, { workId }) {
    const { data, error } = await supabaseClient
      .from("episodes")
      .select(EPISODE_SUMMARY_SELECT_COLUMNS)
      .eq("work_id", workId)
      .order("episode_number", { ascending: true })
      .order("id", { ascending: true });

    if (error) {
      throw createRepositoryError(
        "EPISODES_LIST_QUERY_FAILED",
        "회차 목록을 조회하지 못했습니다.",
        error,
      );
    }

    const parsed = episodeSummaryRecordSchema.array().safeParse(data ?? []);
    if (!parsed.success) {
      throw new RepositoryError(
        "EPISODES_LIST_PARSE_FAILED",
        "회차 목록 응답 파싱에 실패했습니다.",
      );
    }

    return parsed.data.map(mapEpisodeSummaryRecord);
  },

  async getEpisodeByIdForWork(supabaseClient, { workId, episodeId }) {
    const { data, error } = await supabaseClient
      .from("episodes")
      .select(EPISODE_SELECT_COLUMNS)
      .eq("id", episodeId)
      .eq("work_id", workId)
      .maybeSingle();

    if (error) {
      throw createRepositoryError(
        "EPISODE_QUERY_FAILED",
        "회차 정보를 조회하지 못했습니다.",
        error,
      );
    }

    if (!data) {
      return null;
    }

    const parsed = episodeRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "EPISODE_PARSE_FAILED",
        "회차 응답 파싱에 실패했습니다.",
      );
    }

    return mapEpisodeRecord(parsed.data);
  },

  async autosaveEpisodeForWork(
    supabaseClient,
    {
      workId,
      episodeId,
      contentJson,
      contentText,
      charCount,
      charCountWithSpaces,
      writingTimeDeltaSeconds,
      clientVersion,
    },
  ) {
    const { data, error } = await supabaseClient
      .rpc("autosave_episode_for_work", {
        p_work_id: workId,
        p_episode_id: episodeId,
        p_content_json: contentJson,
        p_content_text: contentText,
        p_char_count: charCount,
        p_char_count_with_spaces: charCountWithSpaces,
        p_writing_time_delta_seconds: writingTimeDeltaSeconds,
        p_client_version: clientVersion,
      })
      .single();

    if (error) {
      throw createRepositoryError(
        "EPISODE_AUTOSAVE_FAILED",
        "회차 자동 저장에 실패했습니다.",
        error,
      );
    }

    const parsed = autosaveEpisodeRpcResultSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "EPISODE_AUTOSAVE_PARSE_FAILED",
        "자동 저장 회차 응답 파싱에 실패했습니다.",
      );
    }

    if (parsed.data.result_code === "saved") {
      return {
        outcome: "saved",
        savedAt: parsed.data.saved_at,
        version: parsed.data.version,
      };
    }

    return {
      outcome: parsed.data.result_code,
    };
  },

  async createEpisodeForWork(supabaseClient, input) {
    const { data, error } = await supabaseClient
      .from("episodes")
      .insert({
        work_id: input.workId,
        episode_number: input.episodeNumber,
        episode_type: input.episodeType,
        title: input.title ?? null,
      })
      .select("*")
      .single();

    if (error) {
      throw createRepositoryError(
        "EPISODE_CREATE_FAILED",
        "회차를 생성하지 못했습니다.",
        error,
      );
    }

    const parsed = episodeRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "EPISODE_CREATE_PARSE_FAILED",
        "생성된 회차 응답 파싱에 실패했습니다.",
      );
    }

    return mapEpisodeRecord(parsed.data);
  },

  async updateEpisodeForWork(supabaseClient, input) {
    const { data, error } = await supabaseClient
      .from("episodes")
      .update({
        ...(input.episodeNumber !== undefined
          ? { episode_number: input.episodeNumber }
          : {}),
        ...(input.episodeType !== undefined
          ? { episode_type: input.episodeType }
          : {}),
        ...(input.title !== undefined ? { title: input.title || null } : {}),
        ...(input.contentJson !== undefined ? { content_json: input.contentJson } : {}),
        ...(input.contentText !== undefined ? { content_text: input.contentText } : {}),
        ...(input.charCount !== undefined ? { char_count: input.charCount } : {}),
        ...(input.charCountWithSpaces !== undefined
          ? { char_count_with_spaces: input.charCountWithSpaces }
          : {}),
        ...(input.writingTimeSeconds !== undefined
          ? { writing_time_seconds: input.writingTimeSeconds }
          : {}),
      })
      .eq("id", input.episodeId)
      .eq("work_id", input.workId)
      .select("*")
      .maybeSingle();

    if (error) {
      throw createRepositoryError(
        "EPISODE_UPDATE_FAILED",
        "회차를 수정하지 못했습니다.",
        error,
      );
    }

    if (!data) {
      return null;
    }

    const parsed = episodeRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "EPISODE_UPDATE_PARSE_FAILED",
        "수정된 회차 응답 파싱에 실패했습니다.",
      );
    }

    return mapEpisodeRecord(parsed.data);
  },

  async deleteEpisodeForWork(supabaseClient, { workId, episodeId }) {
    const { data, error } = await supabaseClient.rpc(
      "delete_episode_and_reorder_work_episodes",
      {
        p_work_id: workId,
        p_episode_id: episodeId,
      },
    );

    if (
      error?.code === "P0001" &&
      error.message.includes("episode_not_found")
    ) {
      return null;
    }

    if (error) {
      throw createRepositoryError(
        "EPISODE_DELETE_FAILED",
        "회차 삭제 및 재정렬에 실패했습니다.",
        error,
      );
    }

    const parsed = episodeSummaryRecordSchema.array().safeParse(data ?? []);
    if (!parsed.success) {
      throw new RepositoryError(
        "EPISODE_DELETE_PARSE_FAILED",
        "삭제 후 회차 목록 응답 파싱에 실패했습니다.",
      );
    }

    return parsed.data.map(mapEpisodeSummaryRecord);
  },

  async updateEpisodeStatusForWork(
    supabaseClient,
    { workId, episodeId, status, expectedCurrentStatus },
  ) {
    const { data, error } = await supabaseClient
      .from("episodes")
      .update({
        status,
      })
      .eq("id", episodeId)
      .eq("work_id", workId)
      .eq("status", expectedCurrentStatus)
      .select("*")
      .maybeSingle();

    if (error) {
      throw createRepositoryError(
        "EPISODE_STATUS_UPDATE_FAILED",
        "회차 상태를 변경하지 못했습니다.",
        error,
      );
    }

    if (!data) {
      return null;
    }

    const parsed = episodeRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "EPISODE_STATUS_UPDATE_PARSE_FAILED",
        "상태 변경 회차 응답 파싱에 실패했습니다.",
      );
    }

    return mapEpisodeRecord(parsed.data);
  },

  async reorderEpisodesByIdsForWork(supabaseClient, { workId, episodeIds }) {
    const { data, error } = await supabaseClient.rpc("reorder_work_episodes", {
      p_work_id: workId,
      p_episode_ids: episodeIds,
    });

    if (error) {
      throw createRepositoryError(
        "EPISODE_REORDER_FAILED",
        "회차 순서를 변경하지 못했습니다.",
        error,
      );
    }

    const parsed = episodeRecordSchema.array().safeParse(data ?? []);
    if (!parsed.success) {
      throw new RepositoryError(
        "EPISODE_REORDER_PARSE_FAILED",
        "회차 순서 변경 응답 파싱에 실패했습니다.",
      );
    }

    return parsed.data.map(mapEpisodeRecord);
  },

  async restoreEpisodeFromVersionForWork(
    supabaseClient,
    {
      workId,
      episodeId,
      contentJson,
      contentText,
      charCount,
      charCountWithSpaces,
      version,
      expectedCurrentVersion,
    },
  ) {
    const { data, error } = await supabaseClient
      .from("episodes")
      .update({
        content_json: contentJson,
        content_text: contentText,
        char_count: charCount,
        char_count_with_spaces: charCountWithSpaces,
        version,
      })
      .eq("id", episodeId)
      .eq("work_id", workId)
      .eq("version", expectedCurrentVersion)
      .select("*")
      .maybeSingle();

    if (error) {
      throw createRepositoryError(
        "EPISODE_ROLLBACK_FAILED",
        "회차 롤백에 실패했습니다.",
        error,
      );
    }

    if (!data) {
      return null;
    }

    const parsed = episodeRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError(
        "EPISODE_ROLLBACK_PARSE_FAILED",
        "롤백 회차 응답 파싱에 실패했습니다.",
      );
    }

    return mapEpisodeRecord(parsed.data);
  },
};
