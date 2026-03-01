import type { AuthenticatedUser } from "@/core/auth/auth-session";
import type { ActionResult, ApiError } from "@/core/types/api-error";
import type { EpisodeVersionMetadata } from "@/core/types/episode-version";
import { computeEditorCharCounts } from "@/core/utils/text-metrics";
import { logger } from "@/core/utils/logger";
import { episodesRepository as defaultEpisodesRepository } from "@/features/works/data/episodes-repository";
import { episodeVersionsRepository as defaultEpisodeVersionsRepository } from "@/features/works/data/episode-versions-repository";
import { RepositoryError } from "@/features/works/data/repository-error";
import { worksRepository as defaultWorksRepository } from "@/features/works/data/works-repository";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof import("@/core/db/supabase/server").createServerSupabaseClient>
>;

/**
 * Represents dependencies required by episode version service functions.
 */
export interface EpisodeVersionServiceContext {
  supabaseClient: ServerSupabaseClient;
  user: AuthenticatedUser;
  worksRepository?: typeof defaultWorksRepository;
  episodesRepository?: typeof defaultEpisodesRepository;
  episodeVersionsRepository?: typeof defaultEpisodeVersionsRepository;
}

type VersionCreateTrigger = "manual" | "autosave" | "analysis" | "status_change";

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

async function loadActiveWorkOrNotFound(
  input: { workId: string },
  context: EpisodeVersionServiceContext,
): Promise<ActionResult<{ workId: string }>> {
  const worksRepository = context.worksRepository ?? defaultWorksRepository;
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

  return { success: true, data: { workId: work.id } };
}

/**
 * Lists episode version snapshots metadata.
 */
export async function listEpisodeVersionsForUser(
  input: { workId: string; episodeId: string },
  context: EpisodeVersionServiceContext,
): Promise<ActionResult<{ versions: EpisodeVersionMetadata[] }>> {
  const episodesRepository = context.episodesRepository ?? defaultEpisodesRepository;
  const episodeVersionsRepository =
    context.episodeVersionsRepository ?? defaultEpisodeVersionsRepository;

  try {
    // Work ownership + episode existence are independent — run in parallel
    const [workResult, episode] = await Promise.all([
      loadActiveWorkOrNotFound({ workId: input.workId }, context),
      episodesRepository.getEpisodeByIdForWork(
        context.supabaseClient,
        { workId: input.workId, episodeId: input.episodeId },
      ),
    ]);
    if (!workResult.success) {
      return workResult;
    }
    if (!episode) {
      return {
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "회차를 찾을 수 없습니다.",
        },
      };
    }

    const versions = await episodeVersionsRepository.listEpisodeVersionMetadataForEpisode(
      context.supabaseClient,
      { episodeId: input.episodeId },
    );

    return {
      success: true,
      data: { versions },
    };
  } catch (error: unknown) {
    if (error instanceof RepositoryError) {
      return {
        success: false,
        error: mapRepositoryErrorToApiError(error),
      };
    }

    logger.error(
      "episode_version_service.list_versions.failed",
      { userId: context.user.id, workId: input.workId, episodeId: input.episodeId },
      error,
    );

    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

/**
 * Creates a version snapshot from the current episode content.
 */
export async function createEpisodeVersionSnapshotForUser(
  input: { workId: string; episodeId: string; trigger: VersionCreateTrigger },
  context: EpisodeVersionServiceContext,
): Promise<ActionResult<{ version: EpisodeVersionMetadata }>> {
  const episodesRepository = context.episodesRepository ?? defaultEpisodesRepository;
  const episodeVersionsRepository =
    context.episodeVersionsRepository ?? defaultEpisodeVersionsRepository;

  try {
    const [workResult, episode] = await Promise.all([
      loadActiveWorkOrNotFound({ workId: input.workId }, context),
      episodesRepository.getEpisodeByIdForWork(
        context.supabaseClient,
        { workId: input.workId, episodeId: input.episodeId },
      ),
    ]);
    if (!workResult.success) {
      return workResult;
    }
    if (!episode) {
      return {
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "회차를 찾을 수 없습니다.",
        },
      };
    }

    if (!episode.contentJson || episode.contentText === null) {
      return {
        success: false,
        error: {
          code: "INVALID_EPISODE_CONTENT",
          message: "회차 내용이 비어 있어 버전을 생성할 수 없습니다.",
        },
      };
    }

    const { charCount } = computeEditorCharCounts(episode.contentText);
    const version = await episodeVersionsRepository.createSnapshotForEpisode(
      context.supabaseClient,
      {
        episodeId: input.episodeId,
        contentJson: episode.contentJson,
        contentText: episode.contentText,
        charCount,
        trigger: input.trigger,
      },
    );

    return {
      success: true,
      data: { version },
    };
  } catch (error: unknown) {
    if (error instanceof RepositoryError) {
      return {
        success: false,
        error: mapRepositoryErrorToApiError(error),
      };
    }

    logger.error(
      "episode_version_service.create_snapshot.failed",
      { userId: context.user.id, workId: input.workId, episodeId: input.episodeId },
      error,
    );

    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

/**
 * Rolls back an episode to a specific version snapshot.
 */
export async function rollbackEpisodeToVersionForUser(
  input: { workId: string; episodeId: string; targetVersionNo: number },
  context: EpisodeVersionServiceContext,
): Promise<ActionResult<{ restoredVersionNo: number; newVersion: number }>> {
  const episodesRepository = context.episodesRepository ?? defaultEpisodesRepository;
  const episodeVersionsRepository =
    context.episodeVersionsRepository ?? defaultEpisodeVersionsRepository;

  try {
    const [workResult, episode] = await Promise.all([
      loadActiveWorkOrNotFound({ workId: input.workId }, context),
      episodesRepository.getEpisodeByIdForWork(
        context.supabaseClient,
        { workId: input.workId, episodeId: input.episodeId },
      ),
    ]);
    if (!workResult.success) {
      return workResult;
    }
    if (!episode) {
      return {
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "회차를 찾을 수 없습니다.",
        },
      };
    }

    if (!episode.contentJson || episode.contentText === null) {
      return {
        success: false,
        error: {
          code: "INVALID_EPISODE_CONTENT",
          message: "회차 내용이 비어 있어 롤백을 수행할 수 없습니다.",
        },
      };
    }

    const targetSnapshot = await episodeVersionsRepository.getEpisodeVersionSnapshotByNo(
      context.supabaseClient,
      {
        episodeId: input.episodeId,
        versionNo: input.targetVersionNo,
      },
    );

    if (!targetSnapshot) {
      return {
        success: false,
        error: {
          code: "VERSION_NOT_FOUND",
          message: "요청한 버전을 찾을 수 없습니다.",
        },
      };
    }

    const preRollbackCounts = computeEditorCharCounts(episode.contentText);

    const restoredCounts = computeEditorCharCounts(targetSnapshot.contentText);
    const newVersion = episode.version + 1;

    const restoredEpisode = await episodesRepository.restoreEpisodeFromVersionForWork(
      context.supabaseClient,
      {
        workId: input.workId,
        episodeId: input.episodeId,
        contentJson: targetSnapshot.contentJson,
        contentText: targetSnapshot.contentText,
        charCount: restoredCounts.charCount,
        charCountWithSpaces: restoredCounts.charCountWithSpaces,
        version: newVersion,
        expectedCurrentVersion: episode.version,
      },
    );

    if (!restoredEpisode) {
      return {
        success: false,
        error: {
          code: "CONCURRENT_UPDATE",
          message: "회차가 다른 요청에서 먼저 저장되었습니다. 새로고침 후 다시 시도해주세요.",
        },
      };
    }

    try {
      await episodeVersionsRepository.createSnapshotForEpisode(context.supabaseClient, {
        episodeId: input.episodeId,
        contentJson: episode.contentJson,
        contentText: episode.contentText,
        charCount: preRollbackCounts.charCount,
        trigger: "pre_rollback",
      });
    } catch (error: unknown) {
      logger.error(
        "episode_version_service.rollback.pre_rollback_snapshot_failed",
        {
          userId: context.user.id,
          workId: input.workId,
          episodeId: input.episodeId,
          targetVersionNo: input.targetVersionNo,
        },
        error,
      );

      let revertEpisode: Awaited<
        ReturnType<typeof defaultEpisodesRepository.restoreEpisodeFromVersionForWork>
      >;
      try {
        revertEpisode = await episodesRepository.restoreEpisodeFromVersionForWork(
          context.supabaseClient,
          {
            workId: input.workId,
            episodeId: input.episodeId,
            contentJson: episode.contentJson,
            contentText: episode.contentText,
            charCount: preRollbackCounts.charCount,
            charCountWithSpaces: preRollbackCounts.charCountWithSpaces,
            version: restoredEpisode.version + 1,
            expectedCurrentVersion: restoredEpisode.version,
          },
        );
      } catch (revertError: unknown) {
        logger.error(
          "episode_version_service.rollback.revert_failed",
          {
            userId: context.user.id,
            workId: input.workId,
            episodeId: input.episodeId,
            targetVersionNo: input.targetVersionNo,
          },
          revertError,
        );

        return {
          success: false,
          error: {
            code: "UNEXPECTED_ERROR",
            message: "롤백 기록 저장에 실패했습니다. 잠시 후 다시 시도해주세요.",
          },
        };
      }

      if (!revertEpisode) {
        return {
          success: false,
          error: {
            code: "CONCURRENT_UPDATE",
            message: "회차가 다른 요청에서 먼저 저장되었습니다. 새로고침 후 다시 시도해주세요.",
          },
        };
      }

      return {
        success: false,
        error: {
          code: "UNEXPECTED_ERROR",
          message: "롤백 기록 저장에 실패했습니다. 잠시 후 다시 시도해주세요.",
        },
      };
    }

    return {
      success: true,
      data: {
        restoredVersionNo: targetSnapshot.versionNo,
        newVersion: restoredEpisode.version,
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
      "episode_version_service.rollback.failed",
      {
        userId: context.user.id,
        workId: input.workId,
        episodeId: input.episodeId,
        targetVersionNo: input.targetVersionNo,
      },
      error,
    );

    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}
