import type { AuthenticatedUser } from "@/core/auth/auth-session";
import type { ActionResult, ApiError } from "@/core/types/api-error";
import type {
  CodexEntry,
  CodexEntryLink,
  CodexSuggestion,
  EntryLinkSource,
  LinkSuggestionPayload,
  MetaFieldDefinition,
  RelationshipPreset,
  SuggestionType,
} from "@/core/types/codex";
import { linkSuggestionPayloadSchema } from "@/core/types/codex";
import { triggerEmbeddingRefreshForEntryInBackground } from "./codex-search-service";
import { logger } from "@/core/utils/logger";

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
      presetId: string;
      meta?: Record<string, unknown>;
      note?: string;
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
      presetId?: string;
      meta?: Record<string, unknown>;
      note?: string | null;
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
};

type PresetsRepository = {
  getById: (
    supabaseClient: ServerSupabaseClient,
    id: string,
  ) => Promise<RelationshipPreset | null>;
  getBySlug: (
    supabaseClient: ServerSupabaseClient,
    slug: string,
  ) => Promise<RelationshipPreset | null>;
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
  presetsRepository: PresetsRepository;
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

function validateMetaAgainstSchema(
  meta: Record<string, unknown>,
  schema: MetaFieldDefinition[],
): { valid: boolean; error?: string } {
  const allowedKeys = new Set(schema.map((f) => f.key));
  for (const key of Object.keys(meta)) {
    if (!allowedKeys.has(key)) {
      return { valid: false, error: `허용되지 않는 메타 필드: ${key}` };
    }
  }
  for (const field of schema) {
    const value = meta[field.key];
    if (value === undefined || value === null) continue;
    if (field.type === "text" && typeof value !== "string") {
      return { valid: false, error: `${field.label}은(는) 문자열이어야 합니다.` };
    }
    if (field.type === "number" && typeof value !== "number") {
      return { valid: false, error: `${field.label}은(는) 숫자여야 합니다.` };
    }
    if (field.type === "select") {
      if (typeof value !== "string" || !field.options?.includes(value)) {
        return { valid: false, error: `${field.label}은(는) 유효한 선택지여야 합니다.` };
      }
    }
  }
  return { valid: true };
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

// ---------------------------------------------------------------------------
// Entry Link CRUD
// ---------------------------------------------------------------------------

export async function createEntryLinkForWorkForUser(
  input: {
    workId: string;
    fromEntryId: string;
    toEntryId: string;
    presetId: string;
    meta?: Record<string, unknown>;
    note?: string;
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
    // Validate preset exists
    const preset = await context.presetsRepository.getById(
      context.supabaseClient,
      input.presetId,
    );
    if (!preset) {
      return {
        success: false,
        error: { code: "NOT_FOUND", message: "프리셋을 찾을 수 없습니다." },
      };
    }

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

    // Validate category match
    if (preset.sourceCategory !== "*" && preset.sourceCategory !== fromEntry.category) {
      return {
        success: false,
        error: { code: "VALIDATION_ERROR", message: "프리셋의 소스 카테고리가 일치하지 않습니다." },
      };
    }
    if (preset.targetCategory !== "*" && preset.targetCategory !== toEntry.category) {
      return {
        success: false,
        error: { code: "VALIDATION_ERROR", message: "프리셋의 대상 카테고리가 일치하지 않습니다." },
      };
    }

    // Validate meta fields
    if (input.meta && Object.keys(input.meta).length > 0) {
      const metaValidation = validateMetaAgainstSchema(input.meta, preset.metaSchema);
      if (!metaValidation.valid) {
        return {
          success: false,
          error: { code: "VALIDATION_ERROR", message: metaValidation.error! },
        };
      }
    }

    const link = await context.entryLinksRepository.createForWork(
      context.supabaseClient,
      input.workId,
      {
        fromEntryId: input.fromEntryId,
        toEntryId: input.toEntryId,
        presetId: input.presetId,
        meta: input.meta,
        note: input.note,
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
    presetId?: string;
    meta?: Record<string, unknown>;
    note?: string | null;
    startEpisode?: number | null;
    endEpisode?: number | null;
  },
  context: CodexLinkServiceContext,
): Promise<ActionResult<{ link: CodexEntryLink }>> {
  try {
    // If changing preset, validate it exists and validate meta against new schema
    if (input.presetId) {
      const preset = await context.presetsRepository.getById(
        context.supabaseClient,
        input.presetId,
      );
      if (!preset) {
        return {
          success: false,
          error: { code: "NOT_FOUND", message: "프리셋을 찾을 수 없습니다." },
        };
      }
      if (input.meta && Object.keys(input.meta).length > 0) {
        const metaValidation = validateMetaAgainstSchema(input.meta, preset.metaSchema);
        if (!metaValidation.valid) {
          return {
            success: false,
            error: { code: "VALIDATION_ERROR", message: metaValidation.error! },
          };
        }
      }
    }

    const updated = await context.entryLinksRepository.updateForWork(
      context.supabaseClient,
      input.workId,
      input.linkId,
      {
        presetId: input.presetId,
        meta: input.meta,
        note: input.note,
        startEpisode: input.startEpisode,
        endEpisode: input.endEpisode,
      },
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
        error: { code: "ALREADY_RESOLVED", message: "이미 처리된 제안입니다." },
      };
    }

    if (suggestion.suggestionType !== "new_relation") {
      return {
        success: false,
        error: { code: "INVALID_SUGGESTION_TYPE", message: "연결 제안만 처리할 수 있습니다." },
      };
    }

    // Reject: just update status
    if (input.resolution === "rejected") {
      const updated = await context.suggestionsRepository.updateStatus(
        context.supabaseClient,
        input.workId,
        input.suggestionId,
        "rejected",
      );
      return { success: true, data: { suggestion: updated ?? suggestion } };
    }

    // Approve or modify: resolve preset by slug, create link, then update status
    const payload =
      input.resolution === "modified" && input.modifiedPayload
        ? input.modifiedPayload
        : linkSuggestionPayloadSchema.parse(suggestion.suggestedData);

    const fromEntryId = suggestion.targetEntryId;
    if (!fromEntryId) {
      return {
        success: false,
        error: { code: "INVALID_SUGGESTION", message: "제안에 시작 항목이 지정되지 않았습니다." },
      };
    }

    // Look up preset by slug
    const preset = await context.presetsRepository.getBySlug(
      context.supabaseClient,
      payload.presetSlug,
    );
    if (!preset) {
      return {
        success: false,
        error: { code: "NOT_FOUND", message: `프리셋을 찾을 수 없습니다: ${payload.presetSlug}` },
      };
    }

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
      return {
        success: false,
        error: { code: "NOT_FOUND", message: "연결할 항목을 찾을 수 없습니다." },
      };
    }

    // Validate category match
    if (preset.sourceCategory !== "*" && preset.sourceCategory !== fromEntry.category) {
      return {
        success: false,
        error: { code: "VALIDATION_ERROR", message: "프리셋의 소스 카테고리가 일치하지 않습니다." },
      };
    }
    if (preset.targetCategory !== "*" && preset.targetCategory !== toEntry.category) {
      return {
        success: false,
        error: { code: "VALIDATION_ERROR", message: "프리셋의 대상 카테고리가 일치하지 않습니다." },
      };
    }

    const link = await context.entryLinksRepository.createForWork(
      context.supabaseClient,
      input.workId,
      {
        fromEntryId,
        toEntryId: payload.toEntryId,
        presetId: preset.id,
        meta: payload.meta,
        note: payload.note,
        startEpisode: payload.startEpisode,
        endEpisode: payload.endEpisode,
        source: "ai" as EntryLinkSource,
        suggestionId: input.suggestionId,
      },
    );

    const resolvedStatus = input.resolution === "modified" ? "modified" : "approved";
    const updated = await context.suggestionsRepository.updateStatus(
      context.supabaseClient,
      input.workId,
      input.suggestionId,
      resolvedStatus,
    );

    refreshEmbeddingsForLinkEntries(input.workId, fromEntryId, payload.toEntryId, context);

    return { success: true, data: { suggestion: updated ?? suggestion, link } };
  } catch (error: unknown) {
    logger.error(
      "codex_link_service.resolve_suggestion.failed",
      { userId: context.user.id, workId: input.workId, suggestionId: input.suggestionId },
      error,
    );
    return { success: false, error: createUnexpectedError() };
  }
}
