"use server";

import { ZodType } from "zod";
import { AuthError, requireAuth } from "@/core/auth/auth-session";
import {
  archiveWorkInputSchema,
  createWorkInputSchema,
  getWorkInputSchema,
  listWorksInputSchema,
  updateWorkInputSchema,
} from "@/core/types/work";
import {
  createEpisodeInputSchema,
  deleteEpisodeInputSchema,
  getEpisodeInputSchema,
  listEpisodesInputSchema,
  reorderEpisodesInputSchema,
  updateEpisodeInputSchema,
  updateEpisodeStatusInputSchema,
} from "@/core/types/episode";
import { createServerSupabaseClient } from "@/core/db/supabase/server";
import { logger } from "@/core/utils/logger";
import {
  archiveWorkForUser,
  createEpisodeForWorkForUser,
  createWorkForUser,
  deleteEpisodeForWorkForUser,
  getEpisodeForWorkForUser,
  getWorkForUser,
  listEpisodesForWorkForUser,
  listWorksForUser,
  reorderEpisodesForWorkForUser,
  updateEpisodeForWorkForUser,
  updateEpisodeStatusForUser,
  updateWorkForUser,
} from "@/features/works/services/works-service";

type ServiceContext = {
  supabaseClient: Awaited<ReturnType<typeof createServerSupabaseClient>>;
  user: Awaited<ReturnType<typeof requireAuth>>;
};

function createValidationErrorResult(message: string): {
  success: false;
  error: { code: "VALIDATION_ERROR"; message: string };
} {
  return {
    success: false,
    error: {
      code: "VALIDATION_ERROR",
      message,
    },
  };
}

function mapActionError(error: unknown): {
  success: false;
  error: { code: string; message: string };
} {
  if (error instanceof AuthError) {
    return {
      success: false,
      error: {
        code: error.code,
        message: error.message,
      },
    };
  }

  logger.error("works_actions.unexpected_error", undefined, error);
  return {
    success: false,
    error: {
      code: "UNEXPECTED_ERROR",
      message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
    },
  };
}

async function parseInputOrValidationError<T>(
  schema: ZodType<T>,
  input: unknown,
): Promise<{ success: true; data: T } | ReturnType<typeof createValidationErrorResult>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return createValidationErrorResult(firstIssue.message);
  }

  return {
    success: true,
    data: parsed.data,
  };
}

async function createContextOrActionError(): Promise<
  { success: true; data: ServiceContext } | ReturnType<typeof mapActionError>
> {
  try {
    const [supabaseClient, user] = await Promise.all([
      createServerSupabaseClient(),
      requireAuth(),
    ]);
    return {
      success: true,
      data: { supabaseClient, user },
    };
  } catch (error: unknown) {
    return mapActionError(error);
  }
}

/**
 * Lists works accessible to the current user.
 */
export async function listWorksAction(
  input: unknown = {},
): Promise<Awaited<ReturnType<typeof listWorksForUser>>> {
  const parsedInput = await parseInputOrValidationError(
    listWorksInputSchema,
    input,
  );
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return listWorksForUser(parsedInput.data, contextResult.data);
}

/**
 * Gets one work accessible to the current user.
 */
export async function getWorkAction(input: unknown): Promise<Awaited<ReturnType<typeof getWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(getWorkInputSchema, input);
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return getWorkForUser(parsedInput.data, contextResult.data);
}

/**
 * Creates a work for the current user.
 */
export async function createWorkAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof createWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(
    createWorkInputSchema,
    input,
  );
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return createWorkForUser(parsedInput.data, contextResult.data);
}

/**
 * Updates a work for the current user.
 */
export async function updateWorkAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof updateWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(
    updateWorkInputSchema,
    input,
  );
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return updateWorkForUser(parsedInput.data, contextResult.data);
}

/**
 * Archives a work for the current user.
 */
export async function archiveWorkAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof archiveWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(
    archiveWorkInputSchema,
    input,
  );
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return archiveWorkForUser(parsedInput.data, contextResult.data);
}

/**
 * Lists episodes of one work for the current user.
 */
export async function listEpisodesAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof listEpisodesForWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(
    listEpisodesInputSchema,
    input,
  );
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return listEpisodesForWorkForUser(parsedInput.data, contextResult.data);
}

/**
 * Gets one episode of one work for the current user.
 */
export async function getEpisodeAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof getEpisodeForWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(
    getEpisodeInputSchema,
    input,
  );
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return getEpisodeForWorkForUser(parsedInput.data, contextResult.data);
}

/**
 * Creates an episode for one work of the current user.
 */
export async function createEpisodeAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof createEpisodeForWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(
    createEpisodeInputSchema,
    input,
  );
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return createEpisodeForWorkForUser(parsedInput.data, contextResult.data);
}

/**
 * Updates an episode for one work of the current user.
 */
export async function updateEpisodeAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof updateEpisodeForWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(
    updateEpisodeInputSchema,
    input,
  );
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return updateEpisodeForWorkForUser(parsedInput.data, contextResult.data);
}

/**
 * Deletes an episode for one work of the current user.
 */
export async function deleteEpisodeAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof deleteEpisodeForWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(
    deleteEpisodeInputSchema,
    input,
  );
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return deleteEpisodeForWorkForUser(parsedInput.data, contextResult.data);
}

/**
 * Reorders episodes for one work of the current user.
 */
export async function reorderEpisodesAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof reorderEpisodesForWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(
    reorderEpisodesInputSchema,
    input,
  );
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return reorderEpisodesForWorkForUser(parsedInput.data, contextResult.data);
}

/**
 * Updates episode status for one work of the current user.
 */
export async function updateEpisodeStatusAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof updateEpisodeStatusForUser>>> {
  const parsedInput = await parseInputOrValidationError(
    updateEpisodeStatusInputSchema,
    input,
  );
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return updateEpisodeStatusForUser(parsedInput.data, contextResult.data);
}
