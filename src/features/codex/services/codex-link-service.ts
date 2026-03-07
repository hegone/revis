import type { AuthenticatedUser } from "@/core/auth/auth-session";
import type { ActionResult, ApiError } from "@/core/types/api-error";
import type {
  CodexEntry,
  CodexEntryLink,
  CodexSuggestion,
  EntryLinkSource,
  LinkSuggestionPayload,
  RelationPresetKey,
  SuggestionType,
} from "@/core/types/codex";
import { linkSuggestionPayloadSchema } from "@/core/types/codex";
import { triggerEmbeddingRefreshForEntryInBackground } from "./codex-search-service";
import { logger } from "@/core/utils/logger";
import { getRelationPreset } from "@/features/codex/relations/relation-presets";
import { validateRelationProperties } from "@/features/codex/relations/relation-validators";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof import("@/core/db/supabase/server").createServerSupabaseClient>
>;

type CodexRepository = {
  getCodexEntryByIdForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    entryId: string,
  ) => Promise<CodexEntry | null>;
};

type EntryLinksRepository = {
  getByIdForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    linkId: string,
  ) => Promise<CodexEntryLink | null>;
  listForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
  ) => Promise<CodexEntryLink[]>;
  listForEntry: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    entryId: string,
  ) => Promise<CodexEntryLink[]>;
  createForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    input: {
      fromEntryId: string;
      toEntryId: string;
      presetKey: string;
      properties?: Record<string, unknown>;
      description?: string;
      startEpisode?: number;
      endEpisode?: number;
      source: EntryLinkSource;
      suggestionId?: string;
    },
  ) => Promise<CodexEntryLink>;
  updateForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    linkId: string,
    input: {
      presetKey?: string;
      properties?: Record<string, unknown>;
      description?: string | null;
      startEpisode?: number | null;
      endEpisode?: number | null;
    },
  ) => Promise<CodexEntryLink | null>;
  deleteForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    linkId: string,
  ) => Promise<boolean>;
};

type SuggestionsRepository = {
  getByIdForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    suggestionId: string,
  ) => Promise<CodexSuggestion | null>;
  listPendingForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    suggestionType?: SuggestionType,
  ) => Promise<CodexSuggestion[]>;
  updateStatus: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    suggestionId: string,
    status: "approved" | "rejected" | "modified",
  ) => Promise<CodexSuggestion | null>;
  claimResolution: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    suggestionId: string,
  ) => Promise<CodexSuggestion | null>;
  completeResolution: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    suggestionId: string,
    status: "approved" | "rejected" | "modified",
    options?: {
      targetEntryId?: string;
    },
  ) => Promise<CodexSuggestion | null>;
  releaseResolution: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    suggestionId: string,
  ) => Promise<CodexSuggestion | null>;
};

type EmbeddingsWriteRepository = {
  upsertEmbeddingForEntry: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    entryId: string,
    textChunk: string,
    embedding: number[],
  ) => Promise<unknown>;
  upsertEmbeddingForEntryIfEntryUpdatedAtMatches: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    entryId: string,
    expectedEntryUpdatedAt: string,
    textChunk: string,
    embedding: number[],
  ) => Promise<boolean>;
};

type EmbeddingClient = {
  generateEmbedding: (text: string) => Promise<number[]>;
};

type EntryLinksWithDetailsRepository = {
  listForEntryWithDetails: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    entryId: string,
  ) => Promise<import("@/core/types/codex").CodexEntryLinkWithDetails[]>;
};

export interface CodexLinkServiceContext {
  supabaseClient: ServerSupabaseClient;
  user: AuthenticatedUser;
  codexRepository: CodexRepository;
  entryLinksRepository: EntryLinksRepository;
  suggestionsRepository: SuggestionsRepository;
  embeddingsRepository?: EmbeddingsWriteRepository;
  embeddingClient?: EmbeddingClient;
  entryLinksWithDetailsRepository?: EntryLinksWithDetailsRepository;
}

function createUnexpectedError(): ApiError {
  return {
    code: "UNEXPECTED_ERROR",
    message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
  };
}

function requireCompletedSuggestion(
  suggestion: CodexSuggestion | null,
  resolution: "approved" | "rejected" | "modified",
): CodexSuggestion {
  if (suggestion) {
    return suggestion;
  }

  throw new Error(`codex_link_suggestion_completion_missing:${resolution}`);
}

/**
 * Triggers background embedding refresh for both sides of a link.
 * Silently skips if embedding dependencies are not provided.
 */
function refreshEmbeddingsForLinkEntries(
  workId: string,
  fromEntryId: string,
  toEntryId: string,
  context: CodexLinkServiceContext,
): void {
  if (!context.embeddingsRepository || !context.embeddingClient) return;

  const embeddingContext = {
    supabaseClient: context.supabaseClient,
    user: context.user,
    codexRepository: context.codexRepository,
    entryLinksRepository: context.entryLinksWithDetailsRepository,
    embeddingsRepository: context.embeddingsRepository,
    embeddingClient: context.embeddingClient,
  };

  triggerEmbeddingRefreshForEntryInBackground(
    { workId, entryId: fromEntryId },
    embeddingContext,
  );
  triggerEmbeddingRefreshForEntryInBackground(
    { workId, entryId: toEntryId },
    embeddingContext,
  );
}

async function releaseSuggestionResolutionSafely(
  input: { workId: string; suggestionId: string },
  context: Pick<
    CodexLinkServiceContext,
    "supabaseClient" | "user" | "suggestionsRepository"
  >,
) {
  try {
    await context.suggestionsRepository.releaseResolution(
      context.supabaseClient,
      input.workId,
      input.suggestionId,
    );
  } catch (error: unknown) {
    logger.warn(
      "codex_link_service.release_resolution.failed",
      { userId: context.user.id, workId: input.workId, suggestionId: input.suggestionId },
      error,
    );
  }
}

// ---------------------------------------------------------------------------
// Entry Link CRUD
// ---------------------------------------------------------------------------

export async function createEntryLinkForWorkForUser(
  input: {
    workId: string;
    fromEntryId: string;
    toEntryId: string;
    presetKey: RelationPresetKey;
    properties?: Record<string, unknown>;
    description?: string;
    startEpisode?: number;
    endEpisode?: number;
  },
  context: CodexLinkServiceContext,
): Promise<ActionResult<{ link: CodexEntryLink }>> {
  if (input.fromEntryId === input.toEntryId) {
    return {
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "같은 항목끼리는 연결할 수 없습니다.",
      },
    };
  }

  try {
    const preset = getRelationPreset(input.presetKey);

    const [fromEntry, toEntry] = await Promise.all([
      context.codexRepository.getCodexEntryByIdForWork(
        context.supabaseClient,
        input.workId,
        input.fromEntryId,
      ),
      context.codexRepository.getCodexEntryByIdForWork(
        context.supabaseClient,
        input.workId,
        input.toEntryId,
      ),
    ]);

    if (!fromEntry || !toEntry) {
      return {
        success: false,
        error: { code: "NOT_FOUND", message: "연결할 항목을 찾을 수 없습니다." },
      };
    }

    // Validate category pair against preset
    if (!preset.fromCategories.includes(fromEntry.category)) {
      return {
        success: false,
        error: { code: "VALIDATION_ERROR", message: "허용되지 않는 관계입니다." },
      };
    }
    if (!preset.toCategories.includes(toEntry.category)) {
      return {
        success: false,
        error: { code: "VALIDATION_ERROR", message: "허용되지 않는 관계입니다." },
      };
    }

    const properties = input.properties ?? {};
    const propertiesValidation = validateRelationProperties(preset.key, properties);
    if (!propertiesValidation.valid) {
      return {
        success: false,
        error: { code: "VALIDATION_ERROR", message: propertiesValidation.error },
      };
    }

    const link = await context.entryLinksRepository.createForWork(
      context.supabaseClient,
      input.workId,
      {
        fromEntryId: input.fromEntryId,
        toEntryId: input.toEntryId,
        presetKey: preset.key,
        properties,
        description: input.description,
        startEpisode: input.startEpisode,
        endEpisode: input.endEpisode,
        source: "author",
      },
    );

    refreshEmbeddingsForLinkEntries(input.workId, input.fromEntryId, input.toEntryId, context);

    return { success: true, data: { link } };
  } catch (error: unknown) {
    logger.error(
      "codex_link_service.create_link.failed",
      { userId: context.user.id, workId: input.workId },
      error,
    );
    return { success: false, error: createUnexpectedError() };
  }
}

export async function updateEntryLinkForWorkForUser(
  input: {
    workId: string;
    linkId: string;
    presetKey?: RelationPresetKey;
    properties?: Record<string, unknown>;
    description?: string | null;
    startEpisode?: number | null;
    endEpisode?: number | null;
  },
  context: CodexLinkServiceContext,
): Promise<ActionResult<{ link: CodexEntryLink }>> {
  try {
    const existing = await context.entryLinksRepository.getByIdForWork(
      context.supabaseClient,
      input.workId,
      input.linkId,
    );
    if (!existing) {
      return {
        success: false,
        error: { code: "NOT_FOUND", message: "연결을 찾을 수 없습니다." },
      };
    }

    const effectivePresetKey =
      input.presetKey !== undefined ? input.presetKey : existing.presetKey;
    const isSwitchingPreset = input.presetKey !== undefined && input.presetKey !== existing.presetKey;

    const preset = getRelationPreset(effectivePresetKey);

    const [fromEntry, toEntry] = await Promise.all([
      context.codexRepository.getCodexEntryByIdForWork(
        context.supabaseClient,
        input.workId,
        existing.fromEntryId,
      ),
      context.codexRepository.getCodexEntryByIdForWork(
        context.supabaseClient,
        input.workId,
        existing.toEntryId,
      ),
    ]);

    if (!fromEntry || !toEntry) {
      return {
        success: false,
        error: { code: "NOT_FOUND", message: "연결할 항목을 찾을 수 없습니다." },
      };
    }

    if (!preset.fromCategories.includes(fromEntry.category) || !preset.toCategories.includes(toEntry.category)) {
      return {
        success: false,
        error: { code: "VALIDATION_ERROR", message: "허용되지 않는 관계입니다." },
      };
    }

    const shouldUpdateProperties = input.properties !== undefined || isSwitchingPreset;
    const propertiesToUpdate =
      input.properties !== undefined ? input.properties : isSwitchingPreset ? {} : undefined;

    if (shouldUpdateProperties) {
      const propertiesValidation = validateRelationProperties(preset.key, propertiesToUpdate ?? {});
      if (!propertiesValidation.valid) {
        return {
          success: false,
          error: { code: "VALIDATION_ERROR", message: propertiesValidation.error },
        };
      }
    }

    const updateInput: {
      presetKey?: string;
      properties?: Record<string, unknown>;
      description?: string | null;
      startEpisode?: number | null;
      endEpisode?: number | null;
    } = {
      description: input.description,
      startEpisode: input.startEpisode,
      endEpisode: input.endEpisode,
    };

    if (input.presetKey !== undefined) updateInput.presetKey = input.presetKey;
    if (propertiesToUpdate !== undefined) updateInput.properties = propertiesToUpdate;

    const updated = await context.entryLinksRepository.updateForWork(
      context.supabaseClient,
      input.workId,
      input.linkId,
      updateInput,
    );

    if (!updated) {
      return {
        success: false,
        error: { code: "NOT_FOUND", message: "연결을 찾을 수 없습니다." },
      };
    }

    refreshEmbeddingsForLinkEntries(input.workId, updated.fromEntryId, updated.toEntryId, context);

    return { success: true, data: { link: updated } };
  } catch (error: unknown) {
    logger.error(
      "codex_link_service.update_link.failed",
      { userId: context.user.id, workId: input.workId, linkId: input.linkId },
      error,
    );
    return { success: false, error: createUnexpectedError() };
  }
}

export async function deleteEntryLinkForWorkForUser(
  input: { workId: string; linkId: string },
  context: CodexLinkServiceContext,
): Promise<ActionResult<{ deleted: boolean }>> {
  try {
    // Fetch link before deletion to get entry IDs for embedding refresh
    const existingLink = await context.entryLinksRepository.getByIdForWork(
      context.supabaseClient,
      input.workId,
      input.linkId,
    );

    const deleted = await context.entryLinksRepository.deleteForWork(
      context.supabaseClient,
      input.workId,
      input.linkId,
    );

    if (!deleted) {
      return {
        success: false,
        error: { code: "NOT_FOUND", message: "연결을 찾을 수 없습니다." },
      };
    }

    if (existingLink) {
      refreshEmbeddingsForLinkEntries(
        input.workId,
        existingLink.fromEntryId,
        existingLink.toEntryId,
        context,
      );
    }

    return { success: true, data: { deleted: true } };
  } catch (error: unknown) {
    logger.error(
      "codex_link_service.delete_link.failed",
      { userId: context.user.id, workId: input.workId, linkId: input.linkId },
      error,
    );
    return { success: false, error: createUnexpectedError() };
  }
}

export async function listEntryLinksForWorkForUser(
  input: { workId: string },
  context: CodexLinkServiceContext,
): Promise<ActionResult<{ links: CodexEntryLink[] }>> {
  try {
    const links = await context.entryLinksRepository.listForWork(
      context.supabaseClient,
      input.workId,
    );
    return { success: true, data: { links } };
  } catch (error: unknown) {
    logger.error(
      "codex_link_service.list_links.failed",
      { userId: context.user.id, workId: input.workId },
      error,
    );
    return { success: false, error: createUnexpectedError() };
  }
}

export async function listEntryLinksForEntryForUser(
  input: { workId: string; entryId: string },
  context: CodexLinkServiceContext,
): Promise<ActionResult<{ links: CodexEntryLink[] }>> {
  try {
    const links = await context.entryLinksRepository.listForEntry(
      context.supabaseClient,
      input.workId,
      input.entryId,
    );
    return { success: true, data: { links } };
  } catch (error: unknown) {
    logger.error(
      "codex_link_service.list_entry_links.failed",
      { userId: context.user.id, workId: input.workId, entryId: input.entryId },
      error,
    );
    return { success: false, error: createUnexpectedError() };
  }
}

// ---------------------------------------------------------------------------
// Suggestion resolution
// ---------------------------------------------------------------------------

export async function listPendingSuggestionsForWorkForUser(
  input: { workId: string; suggestionType?: SuggestionType },
  context: CodexLinkServiceContext,
): Promise<ActionResult<{ suggestions: CodexSuggestion[] }>> {
  try {
    const suggestions = await context.suggestionsRepository.listPendingForWork(
      context.supabaseClient,
      input.workId,
      input.suggestionType,
    );
    return { success: true, data: { suggestions } };
  } catch (error: unknown) {
    logger.error(
      "codex_link_service.list_suggestions.failed",
      { userId: context.user.id, workId: input.workId },
      error,
    );
    return { success: false, error: createUnexpectedError() };
  }
}

export async function resolveLinkSuggestionForWorkForUser(
  input: {
    workId: string;
    suggestionId: string;
    resolution: "approved" | "rejected" | "modified";
    modifiedPayload?: LinkSuggestionPayload;
  },
  context: CodexLinkServiceContext,
): Promise<ActionResult<{ suggestion: CodexSuggestion; link?: CodexEntryLink }>> {
  let shouldReleaseClaim = false;

  try {
    const suggestion = await context.suggestionsRepository.getByIdForWork(
      context.supabaseClient,
      input.workId,
      input.suggestionId,
    );

    if (!suggestion) {
      return {
        success: false,
        error: { code: "NOT_FOUND", message: "제안을 찾을 수 없습니다." },
      };
    }

    if (suggestion.status !== "pending") {
      return {
        success: false,
        error:
          suggestion.status === "resolving"
            ? { code: "CONCURRENT_UPDATE", message: "다른 처리에서 이미 제안을 반영 중입니다." }
            : { code: "ALREADY_RESOLVED", message: "이미 처리된 제안입니다." },
      };
    }

    if (suggestion.suggestionType !== "new_relation") {
      return {
        success: false,
        error: { code: "INVALID_SUGGESTION_TYPE", message: "연결 제안만 처리할 수 있습니다." },
      };
    }

    let claimedSuggestion = await context.suggestionsRepository.claimResolution(
      context.supabaseClient,
      input.workId,
      input.suggestionId,
    );
    if (!claimedSuggestion) {
      const currentSuggestion = await context.suggestionsRepository.getByIdForWork(
        context.supabaseClient,
        input.workId,
        input.suggestionId,
      );
      if (!currentSuggestion) {
        return {
          success: false,
          error: { code: "NOT_FOUND", message: "제안을 찾을 수 없습니다." },
        };
      }

      if (currentSuggestion.status === "pending") {
        claimedSuggestion = await context.suggestionsRepository.claimResolution(
          context.supabaseClient,
          input.workId,
          input.suggestionId,
        );
        if (claimedSuggestion) {
          shouldReleaseClaim = true;
        }
      }

      if (claimedSuggestion) {
        // Continue with the freshly acquired claim.
      } else {
      return {
        success: false,
        error:
          currentSuggestion.status === "resolving"
            || currentSuggestion.status === "pending"
            ? { code: "CONCURRENT_UPDATE", message: "다른 처리에서 이미 제안을 반영 중입니다." }
            : { code: "ALREADY_RESOLVED", message: "이미 처리된 제안입니다." },
      };
    }
    }
    shouldReleaseClaim = true;

    // Reject: just update status
    if (input.resolution === "rejected") {
      const updated = requireCompletedSuggestion(
        await context.suggestionsRepository.completeResolution(
          context.supabaseClient,
          input.workId,
          input.suggestionId,
          "rejected",
        ),
        "rejected",
      );
      return { success: true, data: { suggestion: updated } };
    }

    // Approve or modify: validate payload, create link, then update status
    const payloadResult =
      input.resolution === "modified" && input.modifiedPayload
        ? { success: true as const, data: input.modifiedPayload }
        : linkSuggestionPayloadSchema.safeParse(suggestion.suggestedData);

    if (!payloadResult.success) {
      await releaseSuggestionResolutionSafely(input, context);
      logger.warn(
        "codex_link_service.resolve_suggestion.invalid_payload",
        { userId: context.user.id, workId: input.workId, suggestionId: input.suggestionId },
        payloadResult.error,
      );
      return {
        success: false,
        error: { code: "VALIDATION_ERROR", message: "제안 데이터 형식이 올바르지 않습니다." },
      };
    }

    const payload = payloadResult.data;

    const fromEntryId = suggestion.targetEntryId;
    if (!fromEntryId) {
      await releaseSuggestionResolutionSafely(input, context);
      return {
        success: false,
        error: { code: "INVALID_SUGGESTION", message: "제안에 시작 항목이 지정되지 않았습니다." },
      };
    }

    const preset = getRelationPreset(payload.presetKey);

    // Validate both entries exist
    const [fromEntry, toEntry] = await Promise.all([
      context.codexRepository.getCodexEntryByIdForWork(
        context.supabaseClient,
        input.workId,
        fromEntryId,
      ),
      context.codexRepository.getCodexEntryByIdForWork(
        context.supabaseClient,
        input.workId,
        payload.toEntryId,
      ),
    ]);

    if (!fromEntry || !toEntry) {
      await releaseSuggestionResolutionSafely(input, context);
      return {
        success: false,
        error: { code: "NOT_FOUND", message: "연결할 항목을 찾을 수 없습니다." },
      };
    }

    if (!preset.fromCategories.includes(fromEntry.category) || !preset.toCategories.includes(toEntry.category)) {
      await releaseSuggestionResolutionSafely(input, context);
      return {
        success: false,
        error: { code: "VALIDATION_ERROR", message: "허용되지 않는 관계입니다." },
      };
    }

    const propertiesValidation = validateRelationProperties(
      preset.key,
      payload.properties ?? {},
    );
    if (!propertiesValidation.valid) {
      await releaseSuggestionResolutionSafely(input, context);
      return {
        success: false,
        error: { code: "VALIDATION_ERROR", message: propertiesValidation.error },
      };
    }

    const link = await context.entryLinksRepository.createForWork(
      context.supabaseClient,
      input.workId,
      {
        fromEntryId,
        toEntryId: payload.toEntryId,
        presetKey: preset.key,
        properties: payload.properties ?? {},
        description: payload.description,
        startEpisode: payload.startEpisode,
        endEpisode: payload.endEpisode,
        source: "ai",
        suggestionId: input.suggestionId,
      },
    );
    shouldReleaseClaim = false;

    const resolvedStatus = input.resolution === "modified" ? "modified" : "approved";
    const updated = requireCompletedSuggestion(
      await context.suggestionsRepository.completeResolution(
        context.supabaseClient,
        input.workId,
        input.suggestionId,
        resolvedStatus,
      ),
      resolvedStatus,
    );

    refreshEmbeddingsForLinkEntries(input.workId, fromEntryId, payload.toEntryId, context);

    return { success: true, data: { suggestion: updated, link } };
  } catch (error: unknown) {
    if (shouldReleaseClaim) {
      await releaseSuggestionResolutionSafely(input, context);
    }
    logger.error(
      "codex_link_service.resolve_suggestion.failed",
      { userId: context.user.id, workId: input.workId, suggestionId: input.suggestionId },
      error,
    );
    return { success: false, error: createUnexpectedError() };
  }
}
