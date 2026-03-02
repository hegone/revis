import type { AuthenticatedUser } from "@/core/auth/auth-session";
import type { ActionResult, ApiError } from "@/core/types/api-error";
import type {
  CodexEntry,
  CodexEntryLink,
  CodexSuggestion,
  EntryLinkSource,
  LinkSuggestionPayload,
  SuggestionType,
} from "@/core/types/codex";
import { linkSuggestionPayloadSchema } from "@/core/types/codex";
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
      linkType: string;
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
      linkType?: string;
      description?: string;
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

export interface CodexLinkServiceContext {
  supabaseClient: ServerSupabaseClient;
  user: AuthenticatedUser;
  codexRepository: CodexRepository;
  entryLinksRepository: EntryLinksRepository;
  suggestionsRepository: SuggestionsRepository;
}

function createUnexpectedError(): ApiError {
  return {
    code: "UNEXPECTED_ERROR",
    message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
  };
}

// ---------------------------------------------------------------------------
// Entry Link CRUD
// ---------------------------------------------------------------------------

export async function createEntryLinkForWorkForUser(
  input: {
    workId: string;
    fromEntryId: string;
    toEntryId: string;
    linkType: string;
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
        error: {
          code: "NOT_FOUND",
          message: "연결할 항목을 찾을 수 없습니다.",
        },
      };
    }

    const link = await context.entryLinksRepository.createForWork(
      context.supabaseClient,
      input.workId,
      {
        fromEntryId: input.fromEntryId,
        toEntryId: input.toEntryId,
        linkType: input.linkType,
        description: input.description,
        startEpisode: input.startEpisode,
        endEpisode: input.endEpisode,
        source: "author",
      },
    );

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
    linkType?: string;
    description?: string;
    startEpisode?: number | null;
    endEpisode?: number | null;
  },
  context: CodexLinkServiceContext,
): Promise<ActionResult<{ link: CodexEntryLink }>> {
  try {
    const updated = await context.entryLinksRepository.updateForWork(
      context.supabaseClient,
      input.workId,
      input.linkId,
      {
        linkType: input.linkType,
        description: input.description,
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

    // Approve or modify: create link then update status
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

    const link = await context.entryLinksRepository.createForWork(
      context.supabaseClient,
      input.workId,
      {
        fromEntryId,
        toEntryId: payload.toEntryId,
        linkType: payload.linkType,
        description: payload.description,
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
