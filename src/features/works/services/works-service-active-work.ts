import type { ActionResult } from "@/core/types/api-error";
import type { Work } from "@/core/types/work";
import {
  type WorksServiceContext,
  getWorksRepository,
} from "@/features/works/services/works-service-context";
import { createWorkNotFoundError } from "@/features/works/services/works-service-errors";

type WorksRepository = ReturnType<typeof getWorksRepository>;

const activeWorkLoadCache = new WeakMap<
  WorksServiceContext,
  Map<WorksRepository, Map<string, Promise<Work | null>>>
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

  const repositoryCacheKey = worksRepository;
  let workKeyCache = repositoryCache.get(repositoryCacheKey);
  if (!workKeyCache) {
    workKeyCache = new Map();
    repositoryCache.set(repositoryCacheKey, workKeyCache);
  }

  const requestKey = `${context.user.id}:${input.workId}`;
  let workPromise = workKeyCache.get(requestKey);
  if (!workPromise) {
    // Rejected lookups must not remain cached, otherwise subsequent reads never recover.
    workPromise = worksRepository
      .getWorkByIdForUser(context.supabaseClient, {
        userId: context.user.id,
        workId: input.workId,
        includeArchived: false,
      })
      .catch((error: unknown) => {
        workKeyCache.delete(requestKey);
        throw error;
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

/**
 * Invalidates a cached active-work lookup in the current request context.
 */
export function invalidateActiveWorkLookupCacheForUser(
  input: { workId: string },
  context: WorksServiceContext,
): void {
  const repositoryCache = activeWorkLoadCache.get(context);
  if (!repositoryCache) {
    return;
  }

  const worksRepository = getWorksRepository(context);
  const workKeyCache = repositoryCache.get(worksRepository);
  if (!workKeyCache) {
    return;
  }

  const requestKey = `${context.user.id}:${input.workId}`;
  workKeyCache.delete(requestKey);

  if (workKeyCache.size === 0) {
    repositoryCache.delete(worksRepository);
  }

  if (repositoryCache.size === 0) {
    activeWorkLoadCache.delete(context);
  }
}
