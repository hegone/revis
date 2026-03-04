import type { AuthenticatedUser } from "@/core/auth/auth-session";
import type { ActionResult } from "@/core/types/api-error";
import type { CodexChangelog, CodexEntry } from "@/core/types/codex";
import { logger } from "@/core/utils/logger";
import type {
  ChangelogRepository,
  CodexRepository,
  ServerSupabaseClient,
} from "@/features/codex/services/codex-service-context";
import {
  createCodexEntryNotFoundError,
  createUnexpectedError,
} from "@/features/codex/services/codex-service-errors";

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
        error: createCodexEntryNotFoundError(),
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
        error: createCodexEntryNotFoundError(),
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
