import type { AuthenticatedUser } from "@/core/auth/auth-session";
import type { ActionResult, ApiError } from "@/core/types/api-error";
import { computeEditorCharCounts } from "@/core/utils/text-metrics";
import { logger } from "@/core/utils/logger";
import { episodesRepository as defaultEpisodesRepository } from "@/features/works/data/episodes-repository";
import { RepositoryError } from "@/features/works/data/repository-error";
import { worksRepository as defaultWorksRepository } from "@/features/works/data/works-repository";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof import("@/core/db/supabase/server").createServerSupabaseClient>
>;

/**
 * Represents dependencies required by editor-facing episode service functions.
 */
export interface EpisodeEditorServiceContext {
  supabaseClient: ServerSupabaseClient;
  user: AuthenticatedUser;
  worksRepository?: typeof defaultWorksRepository;
  episodesRepository?: typeof defaultEpisodesRepository;
}

function createUnexpectedError(): ApiError {
  return {
    code: "UNEXPECTED_ERROR",
    message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
  };
}

function mapRepositoryErrorToApiError(error: RepositoryError): ApiError {
  if (error.code === "WORK_ARCHIVED") {
    return {
      code: "NOT_FOUND",
      message: "작품을 찾을 수 없습니다.",
    };
  }

  return createUnexpectedError();
}

/**
 * Applies editor autosave to an episode (draft-only).
 */
export async function autosaveEpisodeForUser(
  input: {
    workId: string;
    episodeId: string;
    contentJson: unknown;
    contentText: string;
    writingTimeDeltaSeconds: number;
    clientVersion?: number;
  },
  context: EpisodeEditorServiceContext,
): Promise<ActionResult<{ savedAt: string; version: number }>> {
  const worksRepository = context.worksRepository ?? defaultWorksRepository;
  const episodesRepository = context.episodesRepository ?? defaultEpisodesRepository;

  try {
    const work = await worksRepository.getWorkByIdForUser(context.supabaseClient, {
      userId: context.user.id,
      workId: input.workId,
      includeArchived: false,
    });

    if (!work) {
      return {
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "작품을 찾을 수 없습니다.",
        },
      };
    }

    const episode = await episodesRepository.getEpisodeByIdForWork(
      context.supabaseClient,
      { workId: input.workId, episodeId: input.episodeId },
    );

    if (!episode) {
      return {
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "회차를 찾을 수 없습니다.",
        },
      };
    }

    if (episode.status !== "draft") {
      return {
        success: false,
        error: {
          code: "INVALID_EPISODE_STATUS",
          message: "초안 상태에서만 자동 저장이 가능합니다.",
        },
      };
    }

    if (input.clientVersion !== undefined && input.clientVersion !== episode.version) {
      return {
        success: false,
        error: {
          code: "CONCURRENT_UPDATE",
          message: "회차가 다른 요청에서 먼저 저장되었습니다. 새로고침 후 다시 시도해주세요.",
        },
      };
    }

    const { charCount, charCountWithSpaces } = computeEditorCharCounts(input.contentText);
    const newWritingTimeSeconds = episode.writingTimeSeconds + input.writingTimeDeltaSeconds;
    const newVersion = episode.version + 1;

    const updatedEpisode = await episodesRepository.autosaveEpisodeForWork(
      context.supabaseClient,
      {
        workId: input.workId,
        episodeId: input.episodeId,
        contentJson: input.contentJson,
        contentText: input.contentText,
        charCount,
        charCountWithSpaces,
        writingTimeSeconds: newWritingTimeSeconds,
        version: newVersion,
        expectedCurrentVersion: episode.version,
      },
    );

    if (!updatedEpisode) {
      return {
        success: false,
        error: {
          code: "CONCURRENT_UPDATE",
          message: "회차가 다른 요청에서 먼저 저장되었습니다. 새로고침 후 다시 시도해주세요.",
        },
      };
    }

    return {
      success: true,
      data: {
        savedAt: updatedEpisode.updatedAt,
        version: updatedEpisode.version,
      },
    };
  } catch (error: unknown) {
    if (error instanceof RepositoryError) {
      return {
        success: false,
        error: mapRepositoryErrorToApiError(error),
      };
    }

    logger.error(
      "episode_editor_service.autosave.failed",
      { userId: context.user.id, workId: input.workId, episodeId: input.episodeId },
      error,
    );

    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

