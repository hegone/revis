import { cache } from "react";
import type { ActionResult } from "@/core/types/api-error";
import type { Work } from "@/core/types/work";
import {
  defaultWorksRepository,
  type ServerSupabaseClient,
  type WorksServiceContext,
  getWorksRepository,
} from "@/features/works/services/works-service-context";
import { createWorkNotFoundError } from "@/features/works/services/works-service-errors";

const cachedLoadActiveWorkForUser = cache(
  async (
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
  },
);

/**
 * Loads the active work for the authenticated user and normalizes not-found states.
 */
export async function loadActiveWorkForUser(
  input: { workId: string },
  context: WorksServiceContext,
): Promise<ActionResult<{ work: Work }>> {
  const worksRepository = getWorksRepository(context);
  const work = await cachedLoadActiveWorkForUser(
    context.supabaseClient,
    worksRepository,
    context.user.id,
    input.workId,
  );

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
