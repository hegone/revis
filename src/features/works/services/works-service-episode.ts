import type {
  CreateEpisodeInput,
  EpisodeStatus,
  EpisodeStatusBreakdown,
  EpisodeSummary,
  UpdateEpisodeInput,
} from "@/core/types/episode";
import type { ActionResult } from "@/core/types/api-error";
import { computeEditorCharCounts } from "@/core/utils/text-metrics";
import { logger } from "@/core/utils/logger";
import { RepositoryError } from "@/core/db/repository-error";
import { loadActiveWorkForUser } from "@/features/works/services/works-service-active-work";
import {
  defaultEpisodesRepository,
  type WorksServiceContext,
  getEpisodeVersionsRepository,
  getEpisodesRepository,
} from "@/features/works/services/works-service-context";
import {
  createEpisodeNotFoundError,
  createInvalidEpisodeReorderError,
  createStatusTransitionConflictError,
  createUnexpectedError,
  mapRepositoryErrorToApiError,
} from "@/features/works/services/works-service-errors";

/**
 * Lists episodes for a work owned by the authenticated user.
 */
export async function listEpisodesForWorkForUser(
  input: { workId: string },
  context: WorksServiceContext,
): Promise<ActionResult<{ episodes: Awaited<ReturnType<typeof defaultEpisodesRepository.listEpisodesByWorkForUser>> }>> {
  const episodesRepository = getEpisodesRepository(context);

  try {
    const workResult = await loadActiveWorkForUser({ workId: input.workId }, context);
    if (!workResult.success) {
      return {
        success: false,
        error: workResult.error,
      };
    }

    const episodes = await episodesRepository.listEpisodesByWorkForUser(
      context.supabaseClient,
      { workId: input.workId },
    );

    return {
      success: true,
      data: { episodes },
    };
  } catch (error: unknown) {
    logger.error(
      "works_service.list_episodes.failed",
      { userId: context.user.id, workId: input.workId },
      error,
    );
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

/**
 * Lists lightweight episode summaries for a work owned by the authenticated user.
 */
export async function listEpisodeSummariesForWorkForUser(
  input: { workId: string },
  context: WorksServiceContext,
): Promise<ActionResult<{ episodes: EpisodeSummary[] }>> {
  const episodesRepository = getEpisodesRepository(context);

  try {
    const workResult = await loadActiveWorkForUser({ workId: input.workId }, context);
    if (!workResult.success) {
      return {
        success: false,
        error: workResult.error,
      };
    }

    const episodes = await episodesRepository.listEpisodeSummariesByWorkForUser(
      context.supabaseClient,
      { workId: input.workId },
    );

    return {
      success: true,
      data: { episodes },
    };
  } catch (error: unknown) {
    logger.error(
      "works_service.list_episode_summaries.failed",
      { userId: context.user.id, workId: input.workId },
      error,
    );
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

/**
 * Gets a single episode in a work owned by the authenticated user.
 */
export async function getEpisodeForWorkForUser(
  input: { workId: string; episodeId: string },
  context: WorksServiceContext,
): Promise<
  ActionResult<{
    episode: Awaited<ReturnType<typeof defaultEpisodesRepository.getEpisodeByIdForWork>>;
  }>
> {
  const episodesRepository = getEpisodesRepository(context);

  try {
    const workResult = await loadActiveWorkForUser({ workId: input.workId }, context);
    if (!workResult.success) {
      return {
        success: false,
        error: workResult.error,
      };
    }

    const episode = await episodesRepository.getEpisodeByIdForWork(
      context.supabaseClient,
      input,
    );

    if (!episode) {
      return {
        success: false,
        error: createEpisodeNotFoundError(),
      };
    }

    return {
      success: true,
      data: { episode },
    };
  } catch (error: unknown) {
    logger.error(
      "works_service.get_episode.failed",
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
 * Creates an episode in a work owned by the authenticated user.
 */
export async function createEpisodeForWorkForUser(
  input: CreateEpisodeInput,
  context: WorksServiceContext,
): Promise<ActionResult<{ episode: Awaited<ReturnType<typeof defaultEpisodesRepository.createEpisodeForWork>> }>> {
  const episodesRepository = getEpisodesRepository(context);

  try {
    const workResult = await loadActiveWorkForUser({ workId: input.workId }, context);
    if (!workResult.success) {
      return {
        success: false,
        error: workResult.error,
      };
    }

    const episode = await episodesRepository.createEpisodeForWork(
      context.supabaseClient,
      input,
    );

    return {
      success: true,
      data: { episode },
    };
  } catch (error: unknown) {
    if (error instanceof RepositoryError) {
      return {
        success: false,
        error: mapRepositoryErrorToApiError(error),
      };
    }

    logger.error(
      "works_service.create_episode.failed",
      { userId: context.user.id, workId: input.workId },
      error,
    );
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

/**
 * Updates an episode in a work owned by the authenticated user.
 */
export async function updateEpisodeForWorkForUser(
  input: UpdateEpisodeInput,
  context: WorksServiceContext,
): Promise<ActionResult<{ episode: Awaited<ReturnType<typeof defaultEpisodesRepository.updateEpisodeForWork>> }>> {
  const episodesRepository = getEpisodesRepository(context);

  try {
    const workResult = await loadActiveWorkForUser({ workId: input.workId }, context);
    if (!workResult.success) {
      return {
        success: false,
        error: workResult.error,
      };
    }

    const updatedEpisode = await episodesRepository.updateEpisodeForWork(
      context.supabaseClient,
      input,
    );

    if (!updatedEpisode) {
      return {
        success: false,
        error: createEpisodeNotFoundError(),
      };
    }

    return {
      success: true,
      data: { episode: updatedEpisode },
    };
  } catch (error: unknown) {
    if (error instanceof RepositoryError) {
      return {
        success: false,
        error: mapRepositoryErrorToApiError(error),
      };
    }

    logger.error(
      "works_service.update_episode.failed",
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
 * Deletes one episode and returns the server-canonical episode summaries.
 */
export async function deleteEpisodeForWorkForUser(
  input: { workId: string; episodeId: string },
  context: WorksServiceContext,
): Promise<ActionResult<{ episodes: EpisodeSummary[] }>> {
  const episodesRepository = getEpisodesRepository(context);

  try {
    const workResult = await loadActiveWorkForUser({ workId: input.workId }, context);
    if (!workResult.success) {
      return {
        success: false,
        error: workResult.error,
      };
    }

    const episodes = await episodesRepository.deleteEpisodeForWork(
      context.supabaseClient,
      input,
    );

    if (!episodes) {
      return {
        success: false,
        error: createEpisodeNotFoundError(),
      };
    }

    return {
      success: true,
      data: { episodes },
    };
  } catch (error: unknown) {
    if (error instanceof RepositoryError) {
      return {
        success: false,
        error: mapRepositoryErrorToApiError(error),
      };
    }

    logger.error(
      "works_service.delete_episode.failed",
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
 * Reorders episodes in a work owned by the authenticated user.
 */
export async function reorderEpisodesForWorkForUser(
  input: { workId: string; episodeIds: string[] },
  context: WorksServiceContext,
): Promise<ActionResult<{ episodes: Awaited<ReturnType<typeof defaultEpisodesRepository.reorderEpisodesByIdsForWork>> }>> {
  const episodesRepository = getEpisodesRepository(context);

  try {
    const workResult = await loadActiveWorkForUser({ workId: input.workId }, context);
    if (!workResult.success) {
      return {
        success: false,
        error: workResult.error,
      };
    }

    const currentEpisodes = await episodesRepository.listEpisodeSummariesByWorkForUser(
      context.supabaseClient,
      { workId: input.workId },
    );

    const currentEpisodeIds = new Set(currentEpisodes.map((episode) => episode.id));
    const requestedEpisodeIds = new Set(input.episodeIds);

    // Reorder is accepted only when the caller provides all current episodes exactly once.
    if (
      currentEpisodeIds.size !== requestedEpisodeIds.size ||
      currentEpisodeIds.size !== input.episodeIds.length
    ) {
      return {
        success: false,
        error: createInvalidEpisodeReorderError(),
      };
    }

    for (const episodeId of requestedEpisodeIds) {
      if (!currentEpisodeIds.has(episodeId)) {
        return {
          success: false,
          error: createInvalidEpisodeReorderError(),
        };
      }
    }

    const episodes = await episodesRepository.reorderEpisodesByIdsForWork(
      context.supabaseClient,
      input,
    );

    return {
      success: true,
      data: { episodes },
    };
  } catch (error: unknown) {
    if (error instanceof RepositoryError) {
      return {
        success: false,
        error: mapRepositoryErrorToApiError(error),
      };
    }

    logger.error(
      "works_service.reorder_episodes.failed",
      { userId: context.user.id, workId: input.workId },
      error,
    );
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

/**
 * Gets aggregated episode statistics for a list of work IDs.
 */
export async function getEpisodeStatsForWorks(
  workIds: string[],
  context: WorksServiceContext,
): Promise<ActionResult<{ stats: Awaited<ReturnType<typeof defaultEpisodesRepository.getEpisodeStatsByWorkIds>> }>> {
  const episodesRepository = getEpisodesRepository(context);

  try {
    const stats = await episodesRepository.getEpisodeStatsByWorkIds(
      context.supabaseClient,
      workIds,
    );

    return {
      success: true,
      data: { stats },
    };
  } catch (error: unknown) {
    logger.error("works_service.get_episode_stats.failed", { workIds }, error);
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

/**
 * Gets episode status breakdown (count per status) for a list of work IDs.
 */
export async function getEpisodeStatusBreakdownForWorks(
  workIds: string[],
  context: WorksServiceContext,
): Promise<ActionResult<{ breakdowns: Map<string, EpisodeStatusBreakdown> }>> {
  const episodesRepository = getEpisodesRepository(context);

  try {
    const breakdowns = await episodesRepository.getEpisodeStatusBreakdownByWorkIds(
      context.supabaseClient,
      workIds,
    );

    return {
      success: true,
      data: { breakdowns },
    };
  } catch (error: unknown) {
    logger.error("works_service.get_episode_status_breakdown.failed", { workIds }, error);
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

/**
 * Updates an episode status with optimistic concurrency validation.
 */
export async function updateEpisodeStatusForUser(
  input: { workId: string; episodeId: string; status: EpisodeStatus },
  context: WorksServiceContext,
): Promise<ActionResult<{ episode: Awaited<ReturnType<typeof defaultEpisodesRepository.updateEpisodeStatusForWork>> }>> {
  const episodesRepository = getEpisodesRepository(context);
  const episodeVersionsRepository = getEpisodeVersionsRepository(context);

  try {
    const workResult = await loadActiveWorkForUser({ workId: input.workId }, context);
    if (!workResult.success) {
      return {
        success: false,
        error: workResult.error,
      };
    }

    const episode = await episodesRepository.getEpisodeByIdForWork(
      context.supabaseClient,
      { workId: input.workId, episodeId: input.episodeId },
    );

    if (!episode) {
      return {
        success: false,
        error: createEpisodeNotFoundError(),
      };
    }

    // Skip no-op status updates to avoid redundant writes and status_change snapshots.
    if (episode.status === input.status) {
      return {
        success: true,
        data: { episode },
      };
    }

    const updatedEpisode = await episodesRepository.updateEpisodeStatusForWork(
      context.supabaseClient,
      {
        ...input,
        expectedCurrentStatus: episode.status,
      },
    );

    if (!updatedEpisode) {
      return {
        success: false,
        error: createStatusTransitionConflictError(),
      };
    }

    if (updatedEpisode.contentJson && updatedEpisode.contentText !== null) {
      try {
        const { charCount } = computeEditorCharCounts(updatedEpisode.contentText);
        await episodeVersionsRepository.createSnapshotForEpisode(context.supabaseClient, {
          episodeId: updatedEpisode.id,
          contentJson: updatedEpisode.contentJson,
          contentText: updatedEpisode.contentText,
          charCount,
          trigger: "status_change",
        });
      } catch (error: unknown) {
        logger.error(
          "works_service.update_episode_status.snapshot_failed",
          {
            userId: context.user.id,
            workId: input.workId,
            episodeId: input.episodeId,
          },
          error,
        );
      }
    }

    return {
      success: true,
      data: { episode: updatedEpisode },
    };
  } catch (error: unknown) {
    if (error instanceof RepositoryError) {
      return {
        success: false,
        error: mapRepositoryErrorToApiError(error),
      };
    }

    logger.error(
      "works_service.update_episode_status.failed",
      { userId: context.user.id, workId: input.workId, episodeId: input.episodeId },
      error,
    );
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}
