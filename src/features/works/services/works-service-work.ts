import { PLAN_LIMITS } from "@/core/config/plan-limits";
import type { ActionResult } from "@/core/types/api-error";
import type { CreateWorkInput, UpdateWorkInput, Work } from "@/core/types/work";
import { userPlanSchema } from "@/core/types/work";
import { logger } from "@/core/utils/logger";
import { RepositoryError } from "@/core/db/repository-error";
import {
  invalidateActiveWorkLookupCacheForUser,
  loadActiveWorkForUser,
} from "@/features/works/services/works-service-active-work";
import { type WorksServiceContext, getWorksRepository } from "@/features/works/services/works-service-context";
import {
  createUnexpectedError,
  mapRepositoryErrorToApiError,
  createWorkNotFoundError,
} from "@/features/works/services/works-service-errors";

/**
 * Lists works for the authenticated user.
 */
export async function listWorksForUser(
  input: { includeArchived?: boolean },
  context: WorksServiceContext,
): Promise<ActionResult<{ works: Work[] }>> {
  const worksRepository = getWorksRepository(context);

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
  const includeArchived = input.includeArchived ?? false;

  try {
    if (!includeArchived) {
      const activeWorkResult = await loadActiveWorkForUser(
        { workId: input.workId },
        context,
      );
      if (!activeWorkResult.success) {
        return {
          success: false,
          error: activeWorkResult.error,
        };
      }

      return {
        success: true,
        data: { work: activeWorkResult.data.work },
      };
    }

    const worksRepository = getWorksRepository(context);
    const work = await worksRepository.getWorkByIdForUser(context.supabaseClient, {
      userId: context.user.id,
      workId: input.workId,
      includeArchived,
    });

    if (!work) {
      return {
        success: false,
        error: createWorkNotFoundError(),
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
  const worksRepository = getWorksRepository(context);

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
  const worksRepository = getWorksRepository(context);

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
      invalidateActiveWorkLookupCacheForUser({ workId: input.workId }, context);
      return {
        success: false,
        error: createWorkNotFoundError(),
      };
    }

    invalidateActiveWorkLookupCacheForUser({ workId: input.workId }, context);

    return {
      success: true,
      data: { work: updatedWork },
    };
  } catch (error: unknown) {
    invalidateActiveWorkLookupCacheForUser({ workId: input.workId }, context);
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
  const worksRepository = getWorksRepository(context);

  try {
    const archivedWork = await worksRepository.archiveWorkForUser(
      context.supabaseClient,
      { userId: context.user.id, workId: input.workId },
    );

    if (!archivedWork) {
      invalidateActiveWorkLookupCacheForUser({ workId: input.workId }, context);
      return {
        success: false,
        error: createWorkNotFoundError(),
      };
    }

    invalidateActiveWorkLookupCacheForUser({ workId: input.workId }, context);

    return {
      success: true,
      data: { work: archivedWork },
    };
  } catch (error: unknown) {
    invalidateActiveWorkLookupCacheForUser({ workId: input.workId }, context);
    logger.error("works_service.archive_work.failed", { userId: context.user.id }, error);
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
  const worksRepository = getWorksRepository(context);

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
