import { isDeepStrictEqual } from "node:util";
import type { AuthenticatedUser } from "@/core/auth/auth-session";
import type { ActionResult, ApiError } from "@/core/types/api-error";
import type { CharacterRelation, CodexChangelog, CodexEntry } from "@/core/types/codex";
import { safeParseCodexAttributes } from "@/core/types/codex";
import type { UserPlan } from "@/core/types/work";
import { PLAN_LIMITS } from "@/core/config/plan-limits";
import { RepositoryError } from "@/core/db/repository-error";
import { logger } from "@/core/utils/logger";
import { triggerEmbeddingRefreshForEntryInBackground } from "@/features/codex/services/codex-search-service";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof import("@/core/db/supabase/server").createServerSupabaseClient>
>;

type UsersRepository = {
  getUserPlanById: (
    supabaseClient: ServerSupabaseClient,
    userId: string,
  ) => Promise<UserPlan | null>;
};

type CodexRepository = {
  countCodexEntriesForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
  ) => Promise<number>;
  listCodexEntriesForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    filters?: {
      category?: CodexEntry["category"];
      status?: CodexEntry["status"];
      sort?: { key: "name" | "created_at" | "updated_at" | "first_episode"; ascending: boolean };
    },
  ) => Promise<CodexEntry[]>;
  getCodexEntryByIdForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    entryId: string,
  ) => Promise<CodexEntry | null>;
  createCodexEntryForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    input: {
      category: CodexEntry["category"];
      name: string;
      description?: string;
      attributes?: Record<string, unknown>;
      speechSamples?: string[];
      status?: CodexEntry["status"];
      firstEpisode?: number;
      lastEpisode?: number;
    },
  ) => Promise<CodexEntry>;
  updateCodexEntryForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    entryId: string,
    input: {
      name?: string;
      description?: string;
      attributes?: Record<string, unknown>;
      speechSamples?: string[];
      status?: CodexEntry["status"];
      firstEpisode?: number | null;
      lastEpisode?: number | null;
    },
  ) => Promise<CodexEntry>;
  deleteCodexEntryForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    entryId: string,
  ) => Promise<void>;
  searchCodexEntriesByKeyword: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    query: string,
    filters?: {
      category?: CodexEntry["category"];
      status?: CodexEntry["status"];
      sort?: { key: "name" | "created_at" | "updated_at" | "first_episode"; ascending: boolean };
    },
  ) => Promise<CodexEntry[]>;
};

type ChangelogRepository = {
  createChangelogEntry: (
    supabaseClient: ServerSupabaseClient,
    input: {
      codexEntryId: string;
      episodeId?: string | null;
      changeType: "created" | "updated" | "archived";
      fieldName?: string | null;
      oldValue?: unknown | null;
      newValue?: unknown | null;
      confirmedByAuthor?: boolean;
    },
  ) => Promise<CodexChangelog>;
  listChangelogForEntry: (
    supabaseClient: ServerSupabaseClient,
    entryId: string,
    limit?: number,
  ) => Promise<CodexChangelog[]>;
  listRecentChangelogForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    limit?: number,
  ) => Promise<CodexChangelog[]>;
};

type RelationsRepository = {
  getRelationByIdForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    relationId: string,
  ) => Promise<CharacterRelation | null>;
  listRelationsForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
  ) => Promise<CharacterRelation[]>;
  listRelationsForCharacter: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    characterId: string,
  ) => Promise<CharacterRelation[]>;
  createRelationForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    input: {
      characterAId: string;
      characterBId: string;
      relationType: string;
      description?: string;
      startEpisode?: number;
      endEpisode?: number;
    },
  ) => Promise<CharacterRelation>;
  updateRelationForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    relationId: string,
    input: {
      relationType?: string;
      description?: string;
      startEpisode?: number | null;
      endEpisode?: number | null;
    },
  ) => Promise<CharacterRelation | null>;
  deleteRelationForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    relationId: string,
  ) => Promise<boolean>;
};

type CodexEmbeddingsRepository = {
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

/**
 * Represents dependencies required by codex service functions.
 */
export interface CodexServiceContext {
  supabaseClient: ServerSupabaseClient;
  user: AuthenticatedUser;
  usersRepository: UsersRepository;
  codexRepository: CodexRepository;
  changelogRepository: ChangelogRepository;
  relationsRepository?: RelationsRepository;
  embeddingsRepository?: CodexEmbeddingsRepository;
  embeddingClient?: EmbeddingClient;
}

function createUnexpectedError(): ApiError {
  return {
    code: "UNEXPECTED_ERROR",
    message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
  };
}

function isJsonEquivalent(a: unknown, b: unknown): boolean {
  return isDeepStrictEqual(a, b);
}

function triggerCodexEmbeddingRefreshSafely(
  input: {
    workId: string;
    entryId: string;
  },
  context: {
    supabaseClient: ServerSupabaseClient;
    user: AuthenticatedUser;
    codexRepository: Pick<CodexRepository, "getCodexEntryByIdForWork">;
    embeddingsRepository?: CodexEmbeddingsRepository;
    embeddingClient?: EmbeddingClient;
  },
): void {
  if (!context.embeddingsRepository || !context.embeddingClient) {
    return;
  }

  triggerEmbeddingRefreshForEntryInBackground(input, {
    supabaseClient: context.supabaseClient,
    user: context.user,
    codexRepository: context.codexRepository,
    embeddingsRepository: context.embeddingsRepository,
    embeddingClient: context.embeddingClient,
  });
}

/**
 * 기록 실패가 핵심 CRUD 성공을 뒤집지 않도록 changelog 쓰기는 best-effort로 처리한다.
 */
async function recordChangelogEntrySafely(
  input: {
    codexEntryId: string;
    changeType: "created" | "updated" | "archived";
    fieldName?: string | null;
    oldValue?: unknown | null;
    newValue?: unknown | null;
  },
  context: {
    supabaseClient: ServerSupabaseClient;
    userId: string;
    workId: string;
    changelogRepository: Pick<ChangelogRepository, "createChangelogEntry">;
  },
): Promise<void> {
  try {
    await context.changelogRepository.createChangelogEntry(context.supabaseClient, input);
  } catch (error: unknown) {
    logger.warn(
      "codex_service.changelog.best_effort_failed",
      {
        userId: context.userId,
        workId: context.workId,
        codexEntryId: input.codexEntryId,
        changeType: input.changeType,
        fieldName: input.fieldName ?? null,
      },
      error,
    );
  }
}

/**
 * Creates a codex entry for the authenticated user.
 */
export async function createCodexEntryForWorkForUser(
  input: {
    workId: string;
    category: CodexEntry["category"];
    name: string;
    description?: string;
    attributes?: Record<string, unknown>;
    speechSamples?: string[];
    status?: CodexEntry["status"];
    firstEpisode?: number;
    lastEpisode?: number;
  },
  context: CodexServiceContext,
): Promise<ActionResult<{ entry: CodexEntry }>> {
  try {
    const planKey = (await context.usersRepository.getUserPlanById(
      context.supabaseClient,
      context.user.id,
    )) ?? "free";
    const limits = PLAN_LIMITS[planKey];

    if (limits.maxCodexEntries !== Infinity) {
      const currentCount = await context.codexRepository.countCodexEntriesForWork(
        context.supabaseClient,
        input.workId,
      );
      if (currentCount >= limits.maxCodexEntries) {
        return {
          success: false,
          error: {
            code: "PLAN_LIMIT_EXCEEDED",
            message: `${limits.label} 플랜은 설정을 ${limits.maxCodexEntries}개까지만 생성할 수 있습니다.`,
            details: {
              current: currentCount,
              limit: limits.maxCodexEntries,
              plan: planKey,
            },
          },
        };
      }
    }

    const entry = await context.codexRepository.createCodexEntryForWork(
      context.supabaseClient,
      input.workId,
      {
        category: input.category,
        name: input.name,
        description: input.description,
        attributes: input.attributes,
        speechSamples: input.speechSamples,
        status: input.status,
        firstEpisode: input.firstEpisode,
        lastEpisode: input.lastEpisode,
      },
    );

    await recordChangelogEntrySafely(
      {
        codexEntryId: entry.id,
        changeType: "created",
        fieldName: null,
        oldValue: null,
        newValue: entry,
      },
      {
        supabaseClient: context.supabaseClient,
        userId: context.user.id,
        workId: input.workId,
        changelogRepository: context.changelogRepository,
      },
    );

    triggerCodexEmbeddingRefreshSafely(
      {
        workId: input.workId,
        entryId: entry.id,
      },
      {
        supabaseClient: context.supabaseClient,
        user: context.user,
        codexRepository: context.codexRepository,
        embeddingsRepository: context.embeddingsRepository,
        embeddingClient: context.embeddingClient,
      },
    );

    return {
      success: true,
      data: { entry },
    };
  } catch (error: unknown) {
    if (error instanceof RepositoryError && error.code === "CODEX_CREATE_FAILED") {
      if (error.details?.hint === "PLAN_LIMIT_EXCEEDED") {
        return {
          success: false,
          error: {
            code: "PLAN_LIMIT_EXCEEDED",
            message: "현재 요금제의 설정 개수 제한에 도달했습니다.",
            details: error.details,
          },
        };
      }

      if (error.dbCode === "23503" || error.dbCode === "42501") {
        return {
          success: false,
          error: {
            code: "NOT_FOUND",
            message: "작품을 찾을 수 없습니다.",
          },
        };
      }
    }

    logger.error(
      "codex_service.create_entry.failed",
      { userId: context.user.id, workId: input.workId },
      error,
    );
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

/**
 * Lists codex entries for the authenticated user.
 */
export async function listCodexEntriesForWorkForUser(
  input: {
    workId: string;
    category?: CodexEntry["category"];
    status?: CodexEntry["status"];
    sortKey?: "name" | "created_at" | "updated_at" | "first_episode";
    sortAscending?: boolean;
  },
  context: {
    supabaseClient: ServerSupabaseClient;
    user: AuthenticatedUser;
    codexRepository: Pick<CodexRepository, "listCodexEntriesForWork">;
  },
): Promise<ActionResult<{ entries: CodexEntry[] }>> {
  try {
    const entries = await context.codexRepository.listCodexEntriesForWork(
      context.supabaseClient,
      input.workId,
      {
        category: input.category,
        status: input.status,
        sort: input.sortKey
          ? { key: input.sortKey, ascending: input.sortAscending ?? true }
          : undefined,
      },
    );

    return {
      success: true,
      data: { entries },
    };
  } catch (error: unknown) {
    logger.error(
      "codex_service.list_entries.failed",
      { userId: context.user.id, workId: input.workId },
      error,
    );
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

/**
 * Gets a single codex entry for the authenticated user.
 */
export async function getCodexEntryForWorkForUser(
  input: { workId: string; entryId: string },
  context: {
    supabaseClient: ServerSupabaseClient;
    user: AuthenticatedUser;
    codexRepository: Pick<CodexRepository, "getCodexEntryByIdForWork">;
  },
): Promise<ActionResult<{ entry: CodexEntry }>> {
  try {
    const entry = await context.codexRepository.getCodexEntryByIdForWork(
      context.supabaseClient,
      input.workId,
      input.entryId,
    );

    if (!entry) {
      return {
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "설정을 찾을 수 없습니다.",
        },
      };
    }

    return {
      success: true,
      data: { entry },
    };
  } catch (error: unknown) {
    logger.error(
      "codex_service.get_entry.failed",
      { userId: context.user.id, workId: input.workId, codexEntryId: input.entryId },
      error,
    );
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

/**
 * Searches codex entries for the authenticated user.
 */
export async function searchCodexEntriesForWorkForUser(
  input: {
    workId: string;
    query: string;
    category?: CodexEntry["category"];
    status?: CodexEntry["status"];
    sortKey?: "name" | "created_at" | "updated_at" | "first_episode";
    sortAscending?: boolean;
  },
  context: {
    supabaseClient: ServerSupabaseClient;
    user: AuthenticatedUser;
    codexRepository: Pick<CodexRepository, "searchCodexEntriesByKeyword">;
  },
): Promise<ActionResult<{ entries: CodexEntry[] }>> {
  try {
    const entries = await context.codexRepository.searchCodexEntriesByKeyword(
      context.supabaseClient,
      input.workId,
      input.query,
      {
        category: input.category,
        status: input.status,
        sort: input.sortKey
          ? { key: input.sortKey, ascending: input.sortAscending ?? true }
          : undefined,
      },
    );

    return {
      success: true,
      data: { entries },
    };
  } catch (error: unknown) {
    logger.error(
      "codex_service.search_entries.failed",
      { userId: context.user.id, workId: input.workId },
      error,
    );
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

/**
 * Updates a codex entry for the authenticated user.
 */
export async function updateCodexEntryForWorkForUser(
  input: {
    workId: string;
    entryId: string;
    name?: string;
    description?: string;
    attributes?: Record<string, unknown>;
    speechSamples?: string[];
    status?: CodexEntry["status"];
    firstEpisode?: number | null;
    lastEpisode?: number | null;
  },
  context: Omit<CodexServiceContext, "usersRepository">,
): Promise<ActionResult<{ entry: CodexEntry }>> {
  try {
    const current = await context.codexRepository.getCodexEntryByIdForWork(
      context.supabaseClient,
      input.workId,
      input.entryId,
    );
    if (!current) {
      return {
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "설정을 찾을 수 없습니다.",
        },
      };
    }

    const effectiveFirstEpisode =
      input.firstEpisode === undefined ? current.firstEpisode : input.firstEpisode;
    const effectiveLastEpisode =
      input.lastEpisode === undefined ? current.lastEpisode : input.lastEpisode;
    if (
      effectiveFirstEpisode !== null &&
      effectiveLastEpisode !== null &&
      effectiveFirstEpisode > effectiveLastEpisode
    ) {
      return {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "첫 등장 회차는 마지막 등장 회차보다 클 수 없습니다.",
        },
      };
    }

    if (input.attributes !== undefined) {
      const parsedAttributes = safeParseCodexAttributes(current.category, input.attributes);
      if (!parsedAttributes.success) {
        const firstIssue = parsedAttributes.error.issues[0];
        return {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: firstIssue?.message ?? "attributes 형식이 올바르지 않습니다.",
          },
        };
      }
    }

    const nameChanged = input.name !== undefined && input.name !== current.name;
    const descriptionChanged =
      input.description !== undefined && input.description !== (current.description ?? undefined);
    const attributesChanged =
      input.attributes !== undefined && !isJsonEquivalent(input.attributes, current.attributes);
    const speechSamplesChanged =
      input.speechSamples !== undefined &&
      !isJsonEquivalent(input.speechSamples, current.speechSamples);
    const statusChanged = input.status !== undefined && input.status !== current.status;
    const firstEpisodeChanged =
      input.firstEpisode !== undefined && input.firstEpisode !== current.firstEpisode;
    const lastEpisodeChanged =
      input.lastEpisode !== undefined && input.lastEpisode !== current.lastEpisode;

    // Skip no-op writes to keep entry revision stable and avoid unnecessary background refresh races.
    if (
      !nameChanged &&
      !descriptionChanged &&
      !attributesChanged &&
      !speechSamplesChanged &&
      !statusChanged &&
      !firstEpisodeChanged &&
      !lastEpisodeChanged
    ) {
      return {
        success: true,
        data: { entry: current },
      };
    }

    const updated = await context.codexRepository.updateCodexEntryForWork(
      context.supabaseClient,
      input.workId,
      input.entryId,
      {
        name: input.name,
        description: input.description,
        attributes: input.attributes,
        speechSamples: input.speechSamples,
        status: input.status,
        firstEpisode: input.firstEpisode,
        lastEpisode: input.lastEpisode,
      },
    );

    const changedFields: Array<{
      fieldName: string;
      oldValue: unknown;
      newValue: unknown;
    }> = [];

    if (nameChanged) {
      changedFields.push({ fieldName: "name", oldValue: current.name, newValue: updated.name });
    }

    if (descriptionChanged) {
      changedFields.push({
        fieldName: "description",
        oldValue: current.description,
        newValue: updated.description,
      });
    }

    if (attributesChanged) {
      changedFields.push({
        fieldName: "attributes",
        oldValue: current.attributes,
        newValue: updated.attributes,
      });
    }

    if (speechSamplesChanged) {
      changedFields.push({
        fieldName: "speech_samples",
        oldValue: current.speechSamples,
        newValue: updated.speechSamples,
      });
    }

    if (statusChanged) {
      changedFields.push({
        fieldName: "status",
        oldValue: current.status,
        newValue: updated.status,
      });
    }

    if (firstEpisodeChanged) {
      changedFields.push({
        fieldName: "first_episode",
        oldValue: current.firstEpisode,
        newValue: updated.firstEpisode,
      });
    }

    if (lastEpisodeChanged) {
      changedFields.push({
        fieldName: "last_episode",
        oldValue: current.lastEpisode,
        newValue: updated.lastEpisode,
      });
    }

    for (const change of changedFields) {
      await recordChangelogEntrySafely(
        {
          codexEntryId: updated.id,
          changeType: "updated",
          fieldName: change.fieldName,
          oldValue: change.oldValue,
          newValue: change.newValue,
        },
        {
          supabaseClient: context.supabaseClient,
          userId: context.user.id,
          workId: input.workId,
          changelogRepository: context.changelogRepository,
        },
      );
    }

    const shouldRefreshEmbedding = changedFields.some(
      (change) =>
        change.fieldName === "name" ||
        change.fieldName === "description" ||
        change.fieldName === "attributes" ||
        change.fieldName === "speech_samples",
    );

    if (shouldRefreshEmbedding) {
      triggerCodexEmbeddingRefreshSafely(
        {
          workId: input.workId,
          entryId: updated.id,
        },
        {
          supabaseClient: context.supabaseClient,
          user: context.user,
          codexRepository: context.codexRepository,
          embeddingsRepository: context.embeddingsRepository,
          embeddingClient: context.embeddingClient,
        },
      );
    }

    return {
      success: true,
      data: { entry: updated },
    };
  } catch (error: unknown) {
    logger.error(
      "codex_service.update_entry.failed",
      { userId: context.user.id, workId: input.workId, codexEntryId: input.entryId },
      error,
    );
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

/**
 * Deletes a codex entry for the authenticated user.
 *
 * Note: In MVP we hard-delete codex entries (DB FK cascades remove related rows).
 * Deletion events are not persisted in `codex_changelog` because the FK uses
 * `ON DELETE CASCADE` (changelog rows would be removed together).
 */
export async function deleteCodexEntryForWorkForUser(
  input: { workId: string; entryId: string },
  context: Omit<CodexServiceContext, "usersRepository">,
): Promise<ActionResult<{ deleted: true }>> {
  try {
    const current = await context.codexRepository.getCodexEntryByIdForWork(
      context.supabaseClient,
      input.workId,
      input.entryId,
    );
    if (!current) {
      return {
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "설정을 찾을 수 없습니다.",
        },
      };
    }

    await context.codexRepository.deleteCodexEntryForWork(
      context.supabaseClient,
      input.workId,
      input.entryId,
    );

    return {
      success: true,
      data: { deleted: true },
    };
  } catch (error: unknown) {
    logger.error(
      "codex_service.delete_entry.failed",
      { userId: context.user.id, workId: input.workId, codexEntryId: input.entryId },
      error,
    );
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

/**
 * Lists changelog entries for one codex entry of the authenticated user.
 */
export async function getCodexChangelogForEntryForWorkForUser(
  input: { workId: string; entryId: string; limit?: number },
  context: {
    supabaseClient: ServerSupabaseClient;
    user: AuthenticatedUser;
    codexRepository: Pick<CodexRepository, "getCodexEntryByIdForWork">;
    changelogRepository: Pick<ChangelogRepository, "listChangelogForEntry">;
  },
): Promise<ActionResult<{ changelog: CodexChangelog[] }>> {
  try {
    const entry = await context.codexRepository.getCodexEntryByIdForWork(
      context.supabaseClient,
      input.workId,
      input.entryId,
    );
    if (!entry) {
      return {
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "설정을 찾을 수 없습니다.",
        },
      };
    }

    const changelog = await context.changelogRepository.listChangelogForEntry(
      context.supabaseClient,
      input.entryId,
      input.limit,
    );

    return { success: true, data: { changelog } };
  } catch (error: unknown) {
    logger.error(
      "codex_service.get_changelog.failed",
      { userId: context.user.id, workId: input.workId, codexEntryId: input.entryId },
      error,
    );
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

/**
 * Lists recent codex changelog entries for the authenticated user.
 */
export async function getRecentCodexChangesForWorkForUser(
  input: { workId: string; limit?: number },
  context: {
    supabaseClient: ServerSupabaseClient;
    user: AuthenticatedUser;
    changelogRepository: Pick<ChangelogRepository, "listRecentChangelogForWork">;
  },
): Promise<ActionResult<{ changelog: CodexChangelog[] }>> {
  try {
    const changelog = await context.changelogRepository.listRecentChangelogForWork(
      context.supabaseClient,
      input.workId,
      input.limit,
    );

    return { success: true, data: { changelog } };
  } catch (error: unknown) {
    logger.error(
      "codex_service.get_recent_changes.failed",
      { userId: context.user.id, workId: input.workId },
      error,
    );
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

/**
 * Creates a character relation for the authenticated user.
 */
export async function createCharacterRelationForWorkForUser(
  input: {
    workId: string;
    characterAId: string;
    characterBId: string;
    relationType: string;
    description?: string;
    startEpisode?: number;
    endEpisode?: number;
  },
  context: {
    supabaseClient: ServerSupabaseClient;
    user: AuthenticatedUser;
    codexRepository: Pick<CodexRepository, "getCodexEntryByIdForWork">;
    relationsRepository: RelationsRepository;
  },
): Promise<ActionResult<{ relation: CharacterRelation }>> {
  if (input.characterAId === input.characterBId) {
    return {
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "관계는 동일한 캐릭터를 연결할 수 없습니다.",
      },
    };
  }

  try {
    const [characterA, characterB] = await Promise.all([
      context.codexRepository.getCodexEntryByIdForWork(
        context.supabaseClient,
        input.workId,
        input.characterAId,
      ),
      context.codexRepository.getCodexEntryByIdForWork(
        context.supabaseClient,
        input.workId,
        input.characterBId,
      ),
    ]);

    if (!characterA || !characterB) {
      return {
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "캐릭터를 찾을 수 없습니다.",
        },
      };
    }

    if (characterA.category !== "character" || characterB.category !== "character") {
      return {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "관계는 캐릭터 항목끼리만 연결할 수 있습니다.",
        },
      };
    }

    const relation = await context.relationsRepository.createRelationForWork(
      context.supabaseClient,
      input.workId,
      {
        characterAId: input.characterAId,
        characterBId: input.characterBId,
        relationType: input.relationType,
        description: input.description,
        startEpisode: input.startEpisode,
        endEpisode: input.endEpisode,
      },
    );

    return {
      success: true,
      data: { relation },
    };
  } catch (error: unknown) {
    logger.error(
      "codex_service.create_relation.failed",
      { userId: context.user.id, workId: input.workId },
      error,
    );
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

/**
 * Updates a character relation for the authenticated user.
 */
export async function updateCharacterRelationForWorkForUser(
  input: {
    workId: string;
    relationId: string;
    relationType?: string;
    description?: string;
    startEpisode?: number | null;
    endEpisode?: number | null;
  },
  context: {
    supabaseClient: ServerSupabaseClient;
    user: AuthenticatedUser;
    relationsRepository: Pick<RelationsRepository, "getRelationByIdForWork" | "updateRelationForWork">;
  },
): Promise<ActionResult<{ relation: CharacterRelation }>> {
  try {
    const currentRelation = await context.relationsRepository.getRelationByIdForWork(
      context.supabaseClient,
      input.workId,
      input.relationId,
    );
    if (!currentRelation) {
      return {
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "관계를 찾을 수 없습니다.",
        },
      };
    }

    const effectiveStartEpisode =
      input.startEpisode === undefined ? currentRelation.startEpisode : input.startEpisode;
    const effectiveEndEpisode =
      input.endEpisode === undefined ? currentRelation.endEpisode : input.endEpisode;
    if (
      effectiveStartEpisode !== null &&
      effectiveEndEpisode !== null &&
      effectiveStartEpisode > effectiveEndEpisode
    ) {
      return {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "관계 시작 회차는 종료 회차보다 클 수 없습니다.",
        },
      };
    }

    const relation = await context.relationsRepository.updateRelationForWork(
      context.supabaseClient,
      input.workId,
      input.relationId,
      {
        relationType: input.relationType,
        description: input.description,
        startEpisode: input.startEpisode,
        endEpisode: input.endEpisode,
      },
    );

    if (!relation) {
      return {
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "관계를 찾을 수 없습니다.",
        },
      };
    }

    return {
      success: true,
      data: { relation },
    };
  } catch (error: unknown) {
    logger.error(
      "codex_service.update_relation.failed",
      { userId: context.user.id, workId: input.workId, relationId: input.relationId },
      error,
    );
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

/**
 * Lists character relations for the authenticated user.
 */
export async function listCharacterRelationsForWorkForUser(
  input: { workId: string; characterId?: string },
  context: {
    supabaseClient: ServerSupabaseClient;
    user: AuthenticatedUser;
    relationsRepository: Pick<
      RelationsRepository,
      "listRelationsForWork" | "listRelationsForCharacter"
    >;
  },
): Promise<ActionResult<{ relations: CharacterRelation[] }>> {
  try {
    const relations = input.characterId
      ? await context.relationsRepository.listRelationsForCharacter(
        context.supabaseClient,
        input.workId,
        input.characterId,
      )
      : await context.relationsRepository.listRelationsForWork(
        context.supabaseClient,
        input.workId,
      );

    return {
      success: true,
      data: { relations },
    };
  } catch (error: unknown) {
    logger.error(
      "codex_service.list_relations.failed",
      { userId: context.user.id, workId: input.workId },
      error,
    );
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}

/**
 * Deletes a character relation for the authenticated user.
 */
export async function deleteCharacterRelationForWorkForUser(
  input: { workId: string; relationId: string },
  context: {
    supabaseClient: ServerSupabaseClient;
    user: AuthenticatedUser;
    relationsRepository: Pick<RelationsRepository, "deleteRelationForWork">;
  },
): Promise<ActionResult<{ deleted: true }>> {
  try {
    const deleted = await context.relationsRepository.deleteRelationForWork(
      context.supabaseClient,
      input.workId,
      input.relationId,
    );

    if (!deleted) {
      return {
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "관계를 찾을 수 없습니다.",
        },
      };
    }

    return {
      success: true,
      data: { deleted: true },
    };
  } catch (error: unknown) {
    logger.error(
      "codex_service.delete_relation.failed",
      { userId: context.user.id, workId: input.workId, relationId: input.relationId },
      error,
    );
    return {
      success: false,
      error: createUnexpectedError(),
    };
  }
}
