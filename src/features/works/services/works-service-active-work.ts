import type { ActionResult } from "@/core/types/api-error";
import type { Work } from "@/core/types/work";
import {
  type WorksServiceContext,
  getWorksRepository,
} from "@/features/works/services/works-service-context";
import { createWorkNotFoundError } from "@/features/works/services/works-service-errors";

const activeWorkLoadCache = new WeakMap<
  WorksServiceContext,
  Map<object, Map<string, Promise<Work | null>>>
>();

/**
 * Loads the active work for the authenticated user and normalizes not-found states.
 */
export async function loadActiveWorkForUser(
  input: { workId: string },
  context: WorksServiceContext,
): Promise<ActionResult<{ work: Work }>> {
  const worksRepository = getWorksRepository(context);
  let repositoryCache = activeWorkLoadCache.get(context);
  if (!repositoryCache) {
    repositoryCache = new Map();
    activeWorkLoadCache.set(context, repositoryCache);
  }

  const repositoryCacheKey = worksRepository as object;
  let workKeyCache = repositoryCache.get(repositoryCacheKey);
  if (!workKeyCache) {
    workKeyCache = new Map();
    repositoryCache.set(repositoryCacheKey, workKeyCache);
  }

  const requestKey = `${context.user.id}:${input.workId}`;
  let workPromise = workKeyCache.get(requestKey);
  if (!workPromise) {
    workPromise = worksRepository.getWorkByIdForUser(context.supabaseClient, {
      userId: context.user.id,
      workId: input.workId,
      includeArchived: false,
    });
    workKeyCache.set(requestKey, workPromise);
  }

  const work = await workPromise;

  if (!work || work.status === "archived") {
    return {
      success: false,
      error: createWorkNotFoundError(),
    };
  }

  return {
    success: true,
    data: { work },
  };
}
