"use server";

import { ZodType } from "zod";
import { generateEmbedding, generateEmbeddings } from "@/core/ai/embedding-client";
import { AuthError, requireAuth } from "@/core/auth/auth-session";
import { createServerSupabaseClient } from "@/core/db/supabase/server";
import { usersRepository } from "@/core/db/users-repository";
import type { RelationshipPreset } from "@/core/types/codex";
import {
  createCharacterRelationInputSchema,
  createCodexEntryInputSchema,
  createEntryLinkInputSchema,
  deleteCharacterRelationInputSchema,
  deleteCodexEntryInputSchema,
  deleteEntryLinkInputSchema,
  getCodexChangelogInputSchema,
  getCodexEntryInputSchema,
  getRecentCodexChangesInputSchema,
  listCharacterRelationsInputSchema,
  listCodexEntriesInputSchema,
  listEntryLinksInputSchema,
  listPendingSuggestionsInputSchema,
  listPresetsInputSchema,
  quickCreateEntryInputSchema,
  refreshCodexEmbeddingsInputSchema,
  resolveSuggestionInputSchema,
  semanticSearchParamsSchema,
  searchCodexEntriesInputSchema,
  updateCharacterRelationInputSchema,
  updateCodexEntryInputSchema,
  updateEntryLinkInputSchema,
} from "@/core/types/codex";
import { logger } from "@/core/utils/logger";
import {
  createCharacterRelationForWorkForUser,
  createCodexEntryForWorkForUser,
  deleteCharacterRelationForWorkForUser,
  deleteCodexEntryForWorkForUser,
  getCodexChangelogForEntryForWorkForUser,
  getCodexEntryForWorkForUser,
  getRecentCodexChangesForWorkForUser,
  listCharacterRelationsForWorkForUser,
  listCodexEntriesForWorkForUser,
  searchCodexEntriesForWorkForUser,
  updateCharacterRelationForWorkForUser,
  updateCodexEntryForWorkForUser,
} from "@/features/codex/services/codex-service";
import {
  refreshCodexEmbeddingsForWorkForUser,
  semanticSearchCodexForWorkForUser,
} from "@/features/codex/services/codex-search-service";
import { codexRepository } from "@/features/codex/data/codex-repository";
import { codexEmbeddingsRepository } from "@/features/codex/data/codex-embeddings-repository";
import { codexChangelogRepository } from "@/features/codex/data/codex-changelog-repository";
import { characterRelationsRepository } from "@/features/codex/data/character-relations-repository";
import { codexEntryLinksRepository } from "@/features/codex/data/codex-entry-links-repository";
import { codexSuggestionsRepository } from "@/features/codex/data/codex-suggestions-repository";
import { relationshipPresetsRepository } from "@/features/codex/data/relationship-presets-repository";
import {
  listAllPresetsForUser,
  listPresetsForCategoryForUser,
} from "@/features/codex/services/relationship-presets-service";
import {
  createEntryLinkForWorkForUser,
  deleteEntryLinkForWorkForUser,
  listEntryLinksForEntryForUser,
  listEntryLinksForWorkForUser,
  listPendingSuggestionsForWorkForUser,
  resolveLinkSuggestionForWorkForUser,
  updateEntryLinkForWorkForUser,
} from "@/features/codex/services/codex-link-service";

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

  logger.error("codex_actions.unexpected_error", undefined, error);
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
 * Creates a codex entry for one work of the current user.
 */
export async function createCodexEntryAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof createCodexEntryForWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(
    createCodexEntryInputSchema,
    input,
  );
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return createCodexEntryForWorkForUser(parsedInput.data, {
    supabaseClient: contextResult.data.supabaseClient,
    user: contextResult.data.user,
    usersRepository,
    codexRepository,
    changelogRepository: codexChangelogRepository,
    embeddingsRepository: codexEmbeddingsRepository,
    embeddingClient: { generateEmbedding },
  });
}

/**
 * Lists codex entries for one work of the current user.
 */
export async function listCodexEntriesAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof listCodexEntriesForWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(
    listCodexEntriesInputSchema,
    input,
  );
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return listCodexEntriesForWorkForUser(parsedInput.data, {
    supabaseClient: contextResult.data.supabaseClient,
    user: contextResult.data.user,
    codexRepository,
  });
}

/**
 * Gets a single codex entry for one work of the current user.
 */
export async function getCodexEntryAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof getCodexEntryForWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(
    getCodexEntryInputSchema,
    input,
  );
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return getCodexEntryForWorkForUser(parsedInput.data, {
    supabaseClient: contextResult.data.supabaseClient,
    user: contextResult.data.user,
    codexRepository,
  });
}

/**
 * Updates a codex entry for one work of the current user.
 */
export async function updateCodexEntryAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof updateCodexEntryForWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(
    updateCodexEntryInputSchema,
    input,
  );
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return updateCodexEntryForWorkForUser(parsedInput.data, {
    supabaseClient: contextResult.data.supabaseClient,
    user: contextResult.data.user,
    codexRepository,
    changelogRepository: codexChangelogRepository,
    embeddingsRepository: codexEmbeddingsRepository,
    embeddingClient: { generateEmbedding },
  });
}

/**
 * Deletes a codex entry for one work of the current user.
 */
export async function deleteCodexEntryAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof deleteCodexEntryForWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(
    deleteCodexEntryInputSchema,
    input,
  );
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return deleteCodexEntryForWorkForUser(parsedInput.data, {
    supabaseClient: contextResult.data.supabaseClient,
    user: contextResult.data.user,
    codexRepository,
    changelogRepository: codexChangelogRepository,
  });
}

/**
 * Searches codex entries for one work of the current user.
 */
export async function searchCodexEntriesAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof searchCodexEntriesForWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(
    searchCodexEntriesInputSchema,
    input,
  );
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return searchCodexEntriesForWorkForUser(parsedInput.data, {
    supabaseClient: contextResult.data.supabaseClient,
    user: contextResult.data.user,
    codexRepository,
  });
}

/**
 * Runs semantic codex search for one work of the current user.
 */
export async function semanticSearchCodexAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof semanticSearchCodexForWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(
    semanticSearchParamsSchema,
    input,
  );
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return semanticSearchCodexForWorkForUser(parsedInput.data, {
    supabaseClient: contextResult.data.supabaseClient,
    user: contextResult.data.user,
    embeddingsRepository: codexEmbeddingsRepository,
    embeddingClient: { generateEmbedding },
  });
}

/**
 * Rebuilds all codex embeddings for one work of the current user.
 */
export async function refreshCodexEmbeddingsAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof refreshCodexEmbeddingsForWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(
    refreshCodexEmbeddingsInputSchema,
    input,
  );
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return refreshCodexEmbeddingsForWorkForUser(parsedInput.data, {
    supabaseClient: contextResult.data.supabaseClient,
    user: contextResult.data.user,
    codexRepository,
    embeddingsRepository: codexEmbeddingsRepository,
    embeddingClient: { generateEmbedding, generateEmbeddings },
  });
}

/**
 * Gets changelog entries for one codex entry of the current user.
 */
export async function getCodexChangelogAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof getCodexChangelogForEntryForWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(
    getCodexChangelogInputSchema,
    input,
  );
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return getCodexChangelogForEntryForWorkForUser(parsedInput.data, {
    supabaseClient: contextResult.data.supabaseClient,
    user: contextResult.data.user,
    codexRepository,
    changelogRepository: codexChangelogRepository,
  });
}

/**
 * Gets recent codex changes for one work of the current user.
 */
export async function getRecentCodexChangesAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof getRecentCodexChangesForWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(
    getRecentCodexChangesInputSchema,
    input,
  );
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return getRecentCodexChangesForWorkForUser(parsedInput.data, {
    supabaseClient: contextResult.data.supabaseClient,
    user: contextResult.data.user,
    changelogRepository: codexChangelogRepository,
  });
}

/**
 * Lists character relations for one work of the current user.
 * @deprecated Use entry links via `listEntryLinksAction` instead.
 * No longer called from the codex UI. Retained for backward compatibility only.
 */
export async function listCharacterRelationsAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof listCharacterRelationsForWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(
    listCharacterRelationsInputSchema,
    input,
  );
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return listCharacterRelationsForWorkForUser(parsedInput.data, {
    supabaseClient: contextResult.data.supabaseClient,
    user: contextResult.data.user,
    relationsRepository: characterRelationsRepository,
  });
}

/**
 * Creates a character relation for one work of the current user.
 * @deprecated Use `createEntryLinkAction` instead.
 */
export async function createCharacterRelationAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof createCharacterRelationForWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(
    createCharacterRelationInputSchema,
    input,
  );
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return createCharacterRelationForWorkForUser(parsedInput.data, {
    supabaseClient: contextResult.data.supabaseClient,
    user: contextResult.data.user,
    codexRepository,
    relationsRepository: characterRelationsRepository,
  });
}

/**
 * Updates a character relation for one work of the current user.
 * @deprecated Use `updateEntryLinkAction` instead.
 */
export async function updateCharacterRelationAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof updateCharacterRelationForWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(
    updateCharacterRelationInputSchema,
    input,
  );
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return updateCharacterRelationForWorkForUser(parsedInput.data, {
    supabaseClient: contextResult.data.supabaseClient,
    user: contextResult.data.user,
    relationsRepository: characterRelationsRepository,
  });
}

/**
 * Deletes a character relation for one work of the current user.
 * @deprecated Use `deleteEntryLinkAction` instead.
 */
export async function deleteCharacterRelationAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof deleteCharacterRelationForWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(
    deleteCharacterRelationInputSchema,
    input,
  );
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return deleteCharacterRelationForWorkForUser(parsedInput.data, {
    supabaseClient: contextResult.data.supabaseClient,
    user: contextResult.data.user,
    relationsRepository: characterRelationsRepository,
  });
}

// ---------------------------------------------------------------------------
// Entry Links (unified cross-category link model — REV-38)
// ---------------------------------------------------------------------------

function buildLinkServiceContext(ctx: ServiceContext) {
  return {
    supabaseClient: ctx.supabaseClient,
    user: ctx.user,
    codexRepository,
    entryLinksRepository: codexEntryLinksRepository,
    suggestionsRepository: codexSuggestionsRepository,
    presetsRepository: relationshipPresetsRepository,
    embeddingsRepository: codexEmbeddingsRepository,
    embeddingClient: { generateEmbedding },
    entryLinksWithDetailsRepository: codexEntryLinksRepository,
  };
}

export async function listEntryLinksAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof listEntryLinksForWorkForUser | typeof listEntryLinksForEntryForUser>>> {
  const parsedInput = await parseInputOrValidationError(listEntryLinksInputSchema, input);
  if (!parsedInput.success) return parsedInput;

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) return contextResult;

  const serviceCtx = buildLinkServiceContext(contextResult.data);

  if (parsedInput.data.entryId) {
    return listEntryLinksForEntryForUser(
      { workId: parsedInput.data.workId, entryId: parsedInput.data.entryId },
      serviceCtx,
    );
  }

  return listEntryLinksForWorkForUser({ workId: parsedInput.data.workId }, serviceCtx);
}

export async function createEntryLinkAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof createEntryLinkForWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(createEntryLinkInputSchema, input);
  if (!parsedInput.success) return parsedInput;

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) return contextResult;

  return createEntryLinkForWorkForUser(parsedInput.data, buildLinkServiceContext(contextResult.data));
}

export async function updateEntryLinkAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof updateEntryLinkForWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(updateEntryLinkInputSchema, input);
  if (!parsedInput.success) return parsedInput;

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) return contextResult;

  return updateEntryLinkForWorkForUser(parsedInput.data, buildLinkServiceContext(contextResult.data));
}

export async function deleteEntryLinkAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof deleteEntryLinkForWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(deleteEntryLinkInputSchema, input);
  if (!parsedInput.success) return parsedInput;

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) return contextResult;

  return deleteEntryLinkForWorkForUser(parsedInput.data, buildLinkServiceContext(contextResult.data));
}

// ---------------------------------------------------------------------------
// Suggestion Resolution (REV-38)
// ---------------------------------------------------------------------------

export async function listPendingLinkSuggestionsAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof listPendingSuggestionsForWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(listPendingSuggestionsInputSchema, input);
  if (!parsedInput.success) return parsedInput;

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) return contextResult;

  return listPendingSuggestionsForWorkForUser(parsedInput.data, buildLinkServiceContext(contextResult.data));
}

export async function resolveLinkSuggestionAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof resolveLinkSuggestionForWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(resolveSuggestionInputSchema, input);
  if (!parsedInput.success) return parsedInput;

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) return contextResult;

  return resolveLinkSuggestionForWorkForUser(parsedInput.data, buildLinkServiceContext(contextResult.data));
}

// ---------------------------------------------------------------------------
// Relationship Presets (REV-43)
// ---------------------------------------------------------------------------

export async function listPresetsAction(
  input: unknown,
): Promise<{ success: true; data: { presets: RelationshipPreset[] } } | { success: false; error: { code: string; message: string } }> {
  const parsedInput = await parseInputOrValidationError(listPresetsInputSchema, input);
  if (!parsedInput.success) return parsedInput;

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) return contextResult;

  const presetsContext = {
    supabaseClient: contextResult.data.supabaseClient,
    presetsRepository: relationshipPresetsRepository,
  };

  if (parsedInput.data.sourceCategory) {
    return listPresetsForCategoryForUser(
      { sourceCategory: parsedInput.data.sourceCategory },
      presetsContext,
    );
  }
  return listAllPresetsForUser(presetsContext);
}

export async function quickCreateEntryAction(
  input: unknown,
): Promise<Awaited<ReturnType<typeof createCodexEntryForWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(quickCreateEntryInputSchema, input);
  if (!parsedInput.success) return parsedInput;

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) return contextResult;

  return createCodexEntryForWorkForUser(
    {
      workId: parsedInput.data.workId,
      category: parsedInput.data.category,
      name: parsedInput.data.name,
      attributes: {},
    },
    {
      supabaseClient: contextResult.data.supabaseClient,
      user: contextResult.data.user,
      usersRepository,
      codexRepository,
      changelogRepository: codexChangelogRepository,
      embeddingsRepository: codexEmbeddingsRepository,
      embeddingClient: { generateEmbedding },
    },
  );
}

// ---------------------------------------------------------------------------
// Field-Level Update for Inline Editing (Codex UX Overhaul)
// ---------------------------------------------------------------------------

/**
 * Updates individual fields of a codex entry for inline auto-save.
 * Accepts a partial set of fields and delegates to the existing update service.
 */
export async function updateCodexEntryFieldAction(input: {
  workId: string;
  entryId: string;
  fields: {
    name?: string;
    description?: string | null;
    attributes?: Record<string, unknown>;
    speechSamples?: string[];
    firstEpisode?: number | null;
    lastEpisode?: number | null;
    status?: "confirmed" | "draft";
  };
}): Promise<Awaited<ReturnType<typeof updateCodexEntryForWorkForUser>>> {
  const parsedInput = await parseInputOrValidationError(
    updateCodexEntryInputSchema,
    { workId: input.workId, entryId: input.entryId, ...input.fields },
  );
  if (!parsedInput.success) {
    return parsedInput;
  }

  const contextResult = await createContextOrActionError();
  if (!contextResult.success) {
    return contextResult;
  }

  return updateCodexEntryForWorkForUser(parsedInput.data, {
    supabaseClient: contextResult.data.supabaseClient,
    user: contextResult.data.user,
    codexRepository,
    changelogRepository: codexChangelogRepository,
    embeddingsRepository: codexEmbeddingsRepository,
    embeddingClient: { generateEmbedding },
  });
}
