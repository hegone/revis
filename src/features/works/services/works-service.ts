import { cache } from "react";
import type { AuthenticatedUser } from "@/core/auth/auth-session";
import type {
  CreateEpisodeInput,
  EpisodeSummary,
  EpisodeStatus,
  EpisodeStatusBreakdown,
  UpdateEpisodeInput,
} from "@/core/types/episode";
import type { ActionResult, ApiError } from "@/core/types/api-error";
import type { CreateWorkInput, UpdateWorkInput, Work } from "@/core/types/work";
import { userPlanSchema } from "@/core/types/work";
import { PLAN_LIMITS } from "@/core/config/plan-limits";
import { logger } from "@/core/utils/logger";
import { computeEditorCharCounts } from "@/core/utils/text-metrics";
import { episodesRepository as defaultEpisodesRepository } from "@/features/works/data/episodes-repository";
import { episodeVersionsRepository as defaultEpisodeVersionsRepository } from "@/features/works/data/episode-versions-repository";
import { RepositoryError } from "@/features/works/data/repository-error";
import { worksRepository as defaultWorksRepository } from "@/features/works/data/works-repository";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof import("@/core/db/supabase/server").createServerSupabaseClient>
>;

/**
 * Represents dependencies required by works service functions.
 */
export interface WorksServiceContext {
  supabaseClient: ServerSupabaseClient;
  user: AuthenticatedUser;
  worksRepository?: typeof defaultWorksRepository;
  episodesRepository?: typeof defaultEpisodesRepository;
  episodeVersionsRepository?: typeof defaultEpisodeVersionsRepository;
}

function createUnexpectedError(): ApiError {
  return {
    code: "UNEXPECTED_ERROR",
    message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
  };
}

function mapRepositoryErrorToApiError(error: RepositoryError): ApiError {
  if (error.code === "WORK_PLAN_LIMIT_EXCEEDED") {
    return {
      code: "PLAN_LIMIT_EXCEEDED",
      message: "무료 플랜은 작품을 1개까지만 생성할 수 있습니다.",
      details: {
        limit: 1,
        plan: "free",
      },
    };
  }

  if (error.code === "WORK_ARCHIVED") {
    return {
      code: "NOT_FOUND",
      message: "작품을 찾을 수 없습니다.",
    };
  }

  if (error.dbCode === "23505") {
    return {
      code: "EPISODE_NUMBER_CONFLICT",
      message: "같은 작품에 이미 존재하는 회차 번호입니다.",
    };
  }

  return {
    code: "UNEXPECTED_ERROR",
    message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
  };
}

async function loadActiveWorkForUser(
  input: { workId: string },
  context: WorksServiceContext,
): Promise<ActionResult<{ work: Work }>> {
  const worksRepository = context.worksRepository ?? defaultWorksRepository;
  const work = await cachedLoadActiveWorkForUser(
    context.supabaseClient,
    worksRepository,
    context.user.id,
    input.workId,
  );

  if (!work) {
    return {
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "작품을 찾을 수 없습니다.",
      },
    };
  }

  if (work.status === "archived") {
    return {
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "작품을 찾을 수 없습니다.",
      },
    };
  }

  return {
    success: true,
    data: { work },
  };
}

const cachedLoadActiveWorkForUser = cache(async (
  supabaseClient: ServerSupabaseClient,
  worksRepository: typeof defaultWorksRepository,
  userId: string,
  workId: string,
) => {
  return worksRepository.getWorkByIdForUser(supabaseClient, {
    userId,
    workId,
    includeArchived: false,
  });
});

/**
 * Lists works for the authenticated user.
 */
export async function listWorksForUser(
  input: { includeArchived?: boolean },
  context: WorksServiceContext,
): Promise<ActionResult<{ works: Work[] }>> {
  const worksRepository = context.worksRepository ?? defaultWorksRepository;

  try {
    const works = await worksRepository.listWorksForUser(
      context.supabaseClient,
      context.user.id,
      input.includeArchived ?? false,
    );

    return {
      success: true,
      data: { works },
    };
  } catch (error: unknown) {
    logger.error("works_service.list_works.failed", { userId: context.user.id }, error);
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

/**
 * Gets a single work for the authenticated user.
 */
export async function getWorkForUser(
  input: { workId: string; includeArchived?: boolean },
  context: WorksServiceContext,
): Promise<ActionResult<{ work: Work }>> {
  const worksRepository = context.worksRepository ?? defaultWorksRepository;

  try {
    const work = await worksRepository.getWorkByIdForUser(context.supabaseClient, {
      userId: context.user.id,
      workId: input.workId,
      includeArchived: input.includeArchived ?? false,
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

    return {
      success: true,
      data: { work },
    };
  } catch (error: unknown) {
    logger.error("works_service.get_work.failed", { userId: context.user.id }, error);
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

/**
 * Creates a new work for the authenticated user.
 */
export async function createWorkForUser(
  input: CreateWorkInput,
  context: WorksServiceContext,
): Promise<ActionResult<{ work: Work }>> {
  const worksRepository = context.worksRepository ?? defaultWorksRepository;

  try {
    const userPlan = await worksRepository.getUserPlanById(
      context.supabaseClient,
      context.user.id,
    );

    const parsedPlan = userPlanSchema.safeParse(userPlan);
    const planKey = parsedPlan.success ? parsedPlan.data : "free";
    const limits = PLAN_LIMITS[planKey];
    if (limits.maxWorks !== Infinity) {
      const currentWorkCount = await worksRepository.countNonArchivedWorksForUser(
        context.supabaseClient,
        context.user.id,
      );

      if (currentWorkCount >= limits.maxWorks) {
        return {
          success: false,
          error: {
            code: "PLAN_LIMIT_EXCEEDED",
            message: `${limits.label} 플랜은 작품을 ${limits.maxWorks}개까지만 생성할 수 있습니다.`,
            details: {
              current: currentWorkCount,
              limit: limits.maxWorks,
              plan: planKey,
            },
          },
        };
      }
    }

    const work = await worksRepository.createWorkForUser(context.supabaseClient, {
      userId: context.user.id,
      ...input,
    });

    return {
      success: true,
      data: { work },
    };
  } catch (error: unknown) {
    if (error instanceof RepositoryError) {
      return {
        success: false,
        error: mapRepositoryErrorToApiError(error),
      };
    }

    logger.error("works_service.create_work.failed", { userId: context.user.id }, error);
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

/**
 * Updates a work for the authenticated user.
 */
export async function updateWorkForUser(
  input: UpdateWorkInput,
  context: WorksServiceContext,
): Promise<ActionResult<{ work: Work }>> {
  const worksRepository = context.worksRepository ?? defaultWorksRepository;

  try {
    const existingWorkResult = await loadActiveWorkForUser(
      { workId: input.workId },
      context,
    );
    if (!existingWorkResult.success) {
      return {
        success: false,
        error: existingWorkResult.error,
      };
    }

    const updatedWork = await worksRepository.updateWorkForUser(
      context.supabaseClient,
      {
        ...input,
        userId: context.user.id,
      },
    );

    if (!updatedWork) {
      return {
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "작품을 찾을 수 없습니다.",
        },
      };
    }

    return {
      success: true,
      data: { work: updatedWork },
    };
  } catch (error: unknown) {
    logger.error("works_service.update_work.failed", { userId: context.user.id }, error);
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

/**
 * Archives a work for the authenticated user.
 */
export async function archiveWorkForUser(
  input: { workId: string },
  context: WorksServiceContext,
): Promise<ActionResult<{ work: Work }>> {
  const worksRepository = context.worksRepository ?? defaultWorksRepository;

  try {
    const archivedWork = await worksRepository.archiveWorkForUser(
      context.supabaseClient,
      { userId: context.user.id, workId: input.workId },
    );

    if (!archivedWork) {
      return {
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "작품을 찾을 수 없습니다.",
        },
      };
    }

    return {
      success: true,
      data: { work: archivedWork },
    };
  } catch (error: unknown) {
    logger.error("works_service.archive_work.failed", { userId: context.user.id }, error);
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

/**
 * Lists episodes for a work owned by the authenticated user.
 */
export async function listEpisodesForWorkForUser(
  input: { workId: string },
  context: WorksServiceContext,
): Promise<ActionResult<{ episodes: Awaited<ReturnType<typeof defaultEpisodesRepository.listEpisodesByWorkForUser>> }>> {
  const episodesRepository = context.episodesRepository ?? defaultEpisodesRepository;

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
  const episodesRepository = context.episodesRepository ?? defaultEpisodesRepository;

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
  const episodesRepository = context.episodesRepository ?? defaultEpisodesRepository;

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
        error: {
          code: "NOT_FOUND",
          message: "회차를 찾을 수 없습니다.",
        },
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
  const episodesRepository = context.episodesRepository ?? defaultEpisodesRepository;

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
  const episodesRepository = context.episodesRepository ?? defaultEpisodesRepository;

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
        error: {
          code: "NOT_FOUND",
          message: "회차를 찾을 수 없습니다.",
        },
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
 * Deletes an episode in a work owned by the authenticated user.
 */
export async function deleteEpisodeForWorkForUser(
  input: { workId: string; episodeId: string },
  context: WorksServiceContext,
): Promise<ActionResult<{ deleted: true }>> {
  const episodesRepository = context.episodesRepository ?? defaultEpisodesRepository;

  try {
    const workResult = await loadActiveWorkForUser({ workId: input.workId }, context);
    if (!workResult.success) {
      return {
        success: false,
        error: workResult.error,
      };
    }

    const isDeleted = await episodesRepository.deleteEpisodeForWork(
      context.supabaseClient,
      input,
    );

    if (!isDeleted) {
      return {
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "회차를 찾을 수 없습니다.",
        },
      };
    }

    return {
      success: true,
      data: { deleted: true },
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
  const episodesRepository = context.episodesRepository ?? defaultEpisodesRepository;

  try {
    const workResult = await loadActiveWorkForUser({ workId: input.workId }, context);
    if (!workResult.success) {
      return {
        success: false,
        error: workResult.error,
      };
    }

    const currentEpisodes = await episodesRepository.listEpisodesByWorkForUser(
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
        error: {
          code: "REORDER_INVALID",
          message: "회차 순서 변경은 해당 작품의 모든 회차를 중복 없이 포함해야 합니다.",
        },
      };
    }

    for (const episodeId of requestedEpisodeIds) {
      if (!currentEpisodeIds.has(episodeId)) {
        return {
          success: false,
          error: {
            code: "REORDER_INVALID",
            message: "회차 순서 변경은 해당 작품의 모든 회차를 중복 없이 포함해야 합니다.",
          },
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
 * Gets the plan tier for the authenticated user.
 */
export async function getUserPlanForUser(
  context: WorksServiceContext,
): Promise<ActionResult<{ plan: string }>> {
  const worksRepository = context.worksRepository ?? defaultWorksRepository;

  try {
    const plan = await worksRepository.getUserPlanById(
      context.supabaseClient,
      context.user.id,
    );

    return {
      success: true,
      data: { plan: plan ?? "free" },
    };
  } catch (error: unknown) {
    logger.error("works_service.get_user_plan.failed", { userId: context.user.id }, error);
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
  const episodesRepository = context.episodesRepository ?? defaultEpisodesRepository;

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
  const episodesRepository = context.episodesRepository ?? defaultEpisodesRepository;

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
  const episodesRepository = context.episodesRepository ?? defaultEpisodesRepository;
  const episodeVersionsRepository =
    context.episodeVersionsRepository ?? defaultEpisodeVersionsRepository;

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
        error: {
          code: "NOT_FOUND",
          message: "회차를 찾을 수 없습니다.",
        },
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
        error: {
          code: "STATUS_TRANSITION_CONFLICT",
          message: "회차 상태가 다른 요청에서 먼저 변경되었습니다. 새로고침 후 다시 시도해주세요.",
        },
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
