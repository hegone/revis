import type { ActionResult } from "@/core/types/api-error";
import type { CodexEntry } from "@/core/types/codex";
import { safeParseCodexAttributes } from "@/core/types/codex";
import { PLAN_LIMITS } from "@/core/config/plan-limits";
import { RepositoryError } from "@/core/db/repository-error";
import { logger } from "@/core/utils/logger";
import type { CodexServiceContext } from "@/features/codex/services/codex-service-context";
import {
  createCodexEntryNotFoundError,
  createUnexpectedError,
  createWorkNotFoundError,
} from "@/features/codex/services/codex-service-errors";
import {
  isJsonEquivalent,
  recordChangelogEntrySafely,
  triggerCodexEmbeddingRefreshSafely,
} from "@/features/codex/services/codex-service-shared";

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
    confirmedByAuthor?: boolean;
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
        confirmedByAuthor: input.confirmedByAuthor,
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
          error: createWorkNotFoundError(),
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
 * Updates a codex entry for the authenticated user.
 */
export async function updateCodexEntryForWorkForUser(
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
        error: createCodexEntryNotFoundError(),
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
      input.description !== undefined && input.description !== current.description;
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
          confirmedByAuthor: input.confirmedByAuthor,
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
        error: createCodexEntryNotFoundError(),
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
