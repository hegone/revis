import type { AuthenticatedUser } from "@/core/auth/auth-session";
import type { ActionResult, ApiError } from "@/core/types/api-error";
import type {
  CodexCategory,
  CodexEntry,
  CodexEntryLink,
  CodexSuggestion,
  LinkSuggestionPayload,
  SuggestionType,
} from "@/core/types/codex";
import {
  codexCategorySchema,
  extractSettingsNewEntrySuggestionPayloadSchema,
  extractSettingsUpdateEntrySuggestionPayloadSchema,
  linkSuggestionPayloadSchema,
} from "@/core/types/codex";
import { logger } from "@/core/utils/logger";
import type {
  ChangelogRepository,
  CodexEmbeddingsRepository,
  CodexRepository,
  EmbeddingClient,
  ServerSupabaseClient,
  UsersRepository,
} from "@/features/codex/services/codex-service-context";
import type { CodexLinkServiceContext } from "@/features/codex/services/codex-link-service";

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
    options?: {
      targetEntryId?: string;
    },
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

type EntryLinksRepository = CodexLinkServiceContext["entryLinksRepository"];
type EntryLinksWithDetailsRepository = NonNullable<
  CodexLinkServiceContext["entryLinksWithDetailsRepository"]
>;

export interface CodexSuggestionServiceContext {
  supabaseClient: ServerSupabaseClient;
  user: AuthenticatedUser;
  suggestionsRepository: SuggestionsRepository;
  usersRepository: UsersRepository;
  codexRepository: CodexRepository;
  changelogRepository: ChangelogRepository;
  entryLinksRepository: EntryLinksRepository;
  createCodexEntryForWorkForUser: (
    input: {
      workId: string;
      category: CodexCategory;
      name: string;
      description?: string;
      attributes?: Record<string, unknown>;
      speechSamples?: string[];
      status?: CodexEntry["status"];
      firstEpisode?: number;
      lastEpisode?: number;
      confirmedByAuthor?: boolean;
    },
    context: {
      supabaseClient: ServerSupabaseClient;
      user: AuthenticatedUser;
      usersRepository: UsersRepository;
      codexRepository: CodexRepository;
      changelogRepository: ChangelogRepository;
      embeddingsRepository?: CodexEmbeddingsRepository;
      embeddingClient?: EmbeddingClient;
    },
  ) => Promise<ActionResult<{ entry: CodexEntry }>>;
  updateCodexEntryForWorkForUser: (
    input: {
      workId: string;
      entryId: string;
      name?: string;
      description?: string | null;
      attributes?: Record<string, unknown>;
      speechSamples?: string[];
      status?: CodexEntry["status"];
      firstEpisode?: number | null;
      lastEpisode?: number | null;
      confirmedByAuthor?: boolean;
    },
    context: {
      supabaseClient: ServerSupabaseClient;
      user: AuthenticatedUser;
      codexRepository: CodexRepository;
      changelogRepository: ChangelogRepository;
      embeddingsRepository?: CodexEmbeddingsRepository;
      embeddingClient?: EmbeddingClient;
    },
  ) => Promise<ActionResult<{ entry: CodexEntry }>>;
  resolveLinkSuggestionForWorkForUser: (
    input: {
      workId: string;
      suggestionId: string;
      resolution: "approved" | "rejected" | "modified";
      modifiedPayload?: LinkSuggestionPayload;
    },
    context: CodexLinkServiceContext,
  ) => Promise<ActionResult<{ suggestion: CodexSuggestion; link?: CodexEntryLink }>>;
  embeddingsRepository?: CodexEmbeddingsRepository;
  embeddingClient?: EmbeddingClient;
  entryLinksWithDetailsRepository?: EntryLinksWithDetailsRepository;
}

function createUnexpectedError(): ApiError {
  return {
    code: "UNEXPECTED_ERROR",
    message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
  };
}

function buildWriteContext(context: CodexSuggestionServiceContext) {
  return {
    supabaseClient: context.supabaseClient,
    user: context.user,
    usersRepository: context.usersRepository,
    codexRepository: context.codexRepository,
    changelogRepository: context.changelogRepository,
    embeddingsRepository: context.embeddingsRepository,
    embeddingClient: context.embeddingClient,
  };
}

function buildUpdateContext(context: CodexSuggestionServiceContext) {
  return {
    supabaseClient: context.supabaseClient,
    user: context.user,
    codexRepository: context.codexRepository,
    changelogRepository: context.changelogRepository,
    embeddingsRepository: context.embeddingsRepository,
    embeddingClient: context.embeddingClient,
  };
}

function buildLinkContext(context: CodexSuggestionServiceContext): CodexLinkServiceContext {
  return {
    supabaseClient: context.supabaseClient,
    user: context.user,
    codexRepository: context.codexRepository,
    entryLinksRepository: context.entryLinksRepository,
    suggestionsRepository: context.suggestionsRepository,
    embeddingsRepository: context.embeddingsRepository,
    embeddingClient: context.embeddingClient,
    entryLinksWithDetailsRepository: context.entryLinksWithDetailsRepository,
  };
}

function parseNewEntryPayload(payload: unknown) {
  return extractSettingsNewEntrySuggestionPayloadSchema.safeParse(payload);
}

function parseUpdateEntryPayload(payload: unknown) {
  return extractSettingsUpdateEntrySuggestionPayloadSchema.safeParse(payload);
}

function parseSuggestionCategory(category: string | null) {
  return codexCategorySchema.safeParse(category);
}

function requireCompletedSuggestion(
  suggestion: CodexSuggestion | null,
  resolution: "approved" | "rejected" | "modified",
): CodexSuggestion {
  if (suggestion) {
    return suggestion;
  }

  throw new Error(`codex_suggestion_completion_missing:${resolution}`);
}

async function releaseSuggestionResolutionSafely(
  context: Pick<
    CodexSuggestionServiceContext,
    "supabaseClient" | "user" | "suggestionsRepository"
  >,
  input: { workId: string; suggestionId: string },
) {
  try {
    await context.suggestionsRepository.releaseResolution(
      context.supabaseClient,
      input.workId,
      input.suggestionId,
    );
  } catch (error: unknown) {
    logger.warn(
      "codex_suggestion_service.release_resolution.failed",
      { userId: context.user.id, workId: input.workId, suggestionId: input.suggestionId },
      error,
    );
  }
}

async function claimPendingSuggestionForResolution(
  context: Pick<
    CodexSuggestionServiceContext,
    "supabaseClient" | "user" | "suggestionsRepository"
  >,
  input: { workId: string; suggestionId: string },
) {
  const claimed = await context.suggestionsRepository.claimResolution(
    context.supabaseClient,
    input.workId,
    input.suggestionId,
  );
  if (claimed) {
    return {
      success: true as const,
      data: claimed,
    };
  }

  const current = await context.suggestionsRepository.getByIdForWork(
    context.supabaseClient,
    input.workId,
    input.suggestionId,
  );
  if (!current) {
    return {
      success: false as const,
      error: { code: "NOT_FOUND", message: "제안을 찾을 수 없습니다." },
    };
  }

  if (current.status === "pending") {
    const retriedClaim = await context.suggestionsRepository.claimResolution(
      context.supabaseClient,
      input.workId,
      input.suggestionId,
    );
    if (retriedClaim) {
      return {
        success: true as const,
        data: retriedClaim,
      };
    }
  }

  if (current.status === "resolving" || current.status === "pending") {
    return {
      success: false as const,
      error: { code: "CONCURRENT_UPDATE", message: "다른 처리에서 이미 제안을 반영 중입니다." },
    };
  }

  return {
    success: false as const,
    error: { code: "ALREADY_RESOLVED", message: "이미 처리된 제안입니다." },
  };
}

export async function listPendingSuggestionsForWorkForUser(
  input: { workId: string; suggestionType?: SuggestionType },
  context: Pick<
    CodexSuggestionServiceContext,
    "supabaseClient" | "user" | "suggestionsRepository"
  >,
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
      "codex_suggestion_service.list_suggestions.failed",
      { userId: context.user.id, workId: input.workId },
      error,
    );
    return { success: false, error: createUnexpectedError() };
  }
}

async function resolveEntrySuggestionForWorkForUser(
  suggestion: CodexSuggestion,
  input: {
    workId: string;
    suggestionId: string;
    resolution: "approved" | "rejected" | "modified";
    modifiedPayload?: Record<string, unknown>;
  },
  context: CodexSuggestionServiceContext,
): Promise<ActionResult<{ suggestion: CodexSuggestion; entry?: CodexEntry }>> {
  if (suggestion.status !== "pending") {
    return {
      success: false,
      error:
        suggestion.status === "resolving"
          ? { code: "CONCURRENT_UPDATE", message: "다른 처리에서 이미 제안을 반영 중입니다." }
          : { code: "ALREADY_RESOLVED", message: "이미 처리된 제안입니다." },
    };
  }

  const claimedSuggestionResult = await claimPendingSuggestionForResolution(context, input);
  if (!claimedSuggestionResult.success) {
    return claimedSuggestionResult;
  }

  if (input.resolution === "rejected") {
    let updated: CodexSuggestion;
    try {
      updated = requireCompletedSuggestion(
        await context.suggestionsRepository.completeResolution(
          context.supabaseClient,
          input.workId,
          input.suggestionId,
          "rejected",
        ),
        "rejected",
      );
    } catch (error: unknown) {
      await releaseSuggestionResolutionSafely(context, input);
      throw error;
    }

    return {
      success: true,
      data: { suggestion: updated },
    };
  }

  if (suggestion.suggestionType === "new_entry") {
    const payloadResult = parseNewEntryPayload(
      input.resolution === "modified" && input.modifiedPayload
        ? input.modifiedPayload
        : suggestion.suggestedData,
    );
    if (!payloadResult.success) {
      await releaseSuggestionResolutionSafely(context, input);
      return {
        success: false,
        error: { code: "VALIDATION_ERROR", message: "제안 데이터 형식이 올바르지 않습니다." },
      };
    }

    const categoryResult = parseSuggestionCategory(suggestion.category);
    if (!categoryResult.success) {
      await releaseSuggestionResolutionSafely(context, input);
      return {
        success: false,
        error: { code: "INVALID_SUGGESTION", message: "제안 category가 올바르지 않습니다." },
      };
    }

    const writeResult = await context.createCodexEntryForWorkForUser(
      {
        workId: input.workId,
        category: categoryResult.data,
        name: payloadResult.data.name,
        description: payloadResult.data.description,
        attributes: payloadResult.data.attributes,
        speechSamples: payloadResult.data.speechSamples,
        firstEpisode: payloadResult.data.firstEpisode,
        lastEpisode: payloadResult.data.lastEpisode,
        confirmedByAuthor: true,
      },
      buildWriteContext(context),
    );

    if (!writeResult.success) {
      await releaseSuggestionResolutionSafely(context, input);
      return writeResult;
    }

    const resolvedStatus = input.resolution === "modified" ? "modified" : "approved";
    const updatedSuggestion = requireCompletedSuggestion(
      await context.suggestionsRepository.completeResolution(
        context.supabaseClient,
        input.workId,
        input.suggestionId,
        resolvedStatus,
        { targetEntryId: writeResult.data.entry.id },
      ),
      resolvedStatus,
    );

    return {
      success: true,
      data: {
        suggestion: updatedSuggestion,
        entry: writeResult.data.entry,
      },
    };
  }

  const payloadResult = parseUpdateEntryPayload(
    input.resolution === "modified" && input.modifiedPayload
      ? input.modifiedPayload
      : suggestion.suggestedData,
  );
  if (!payloadResult.success) {
    await releaseSuggestionResolutionSafely(context, input);
    return {
      success: false,
      error: { code: "VALIDATION_ERROR", message: "제안 데이터 형식이 올바르지 않습니다." },
    };
  }

  if (!suggestion.targetEntryId) {
    await releaseSuggestionResolutionSafely(context, input);
    return {
      success: false,
      error: { code: "INVALID_SUGGESTION", message: "수정 대상 설정이 없습니다." },
    };
  }

  const writeResult = await context.updateCodexEntryForWorkForUser(
    {
      workId: input.workId,
      entryId: suggestion.targetEntryId,
      name: payloadResult.data.name,
      description: payloadResult.data.description,
      attributes: payloadResult.data.attributes,
      speechSamples: payloadResult.data.speechSamples,
      firstEpisode: payloadResult.data.firstEpisode,
      lastEpisode: payloadResult.data.lastEpisode,
      confirmedByAuthor: true,
    },
    buildUpdateContext(context),
  );

  if (!writeResult.success) {
    await releaseSuggestionResolutionSafely(context, input);
    return writeResult;
  }

  const resolvedStatus = input.resolution === "modified" ? "modified" : "approved";
  const updatedSuggestion = requireCompletedSuggestion(
    await context.suggestionsRepository.completeResolution(
      context.supabaseClient,
      input.workId,
      input.suggestionId,
      resolvedStatus,
    ),
    resolvedStatus,
  );

  return {
    success: true,
    data: {
      suggestion: updatedSuggestion,
      entry: writeResult.data.entry,
    },
  };
}

export async function resolveSuggestionForWorkForUser(
  input: {
    workId: string;
    suggestionId: string;
    resolution: "approved" | "rejected" | "modified";
    modifiedPayload?: Record<string, unknown>;
  },
  context: CodexSuggestionServiceContext,
): Promise<ActionResult<{ suggestion: CodexSuggestion; entry?: CodexEntry; link?: CodexEntryLink }>> {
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

    if (suggestion.suggestionType === "new_relation") {
      if (input.resolution === "modified" && input.modifiedPayload) {
        const modifiedPayloadResult = linkSuggestionPayloadSchema.safeParse(input.modifiedPayload);
        if (!modifiedPayloadResult.success) {
          return {
            success: false,
            error: { code: "VALIDATION_ERROR", message: "제안 데이터 형식이 올바르지 않습니다." },
          };
        }

        return await context.resolveLinkSuggestionForWorkForUser(
          {
            workId: input.workId,
            suggestionId: input.suggestionId,
            resolution: input.resolution,
            modifiedPayload: modifiedPayloadResult.data,
          },
          buildLinkContext(context),
        );
      }

      return await context.resolveLinkSuggestionForWorkForUser(
        {
          workId: input.workId,
          suggestionId: input.suggestionId,
          resolution: input.resolution,
        },
        buildLinkContext(context),
      );
    }

    return await resolveEntrySuggestionForWorkForUser(suggestion, input, context);
  } catch (error: unknown) {
    logger.error(
      "codex_suggestion_service.resolve_suggestion.failed",
      { userId: context.user.id, workId: input.workId, suggestionId: input.suggestionId },
      error,
    );
    return { success: false, error: createUnexpectedError() };
  }
}
