import { isDeepStrictEqual } from "node:util";
import type { AuthenticatedUser } from "@/core/auth/auth-session";
import { logger } from "@/core/utils/logger";
import { triggerEmbeddingRefreshForEntryInBackground } from "@/features/codex/services/codex-search-service";
import type {
  ChangelogRepository,
  CodexEmbeddingsRepository,
  CodexRepository,
  EmbeddingClient,
  ServerSupabaseClient,
} from "@/features/codex/services/codex-service-context";

/**
 * Compares two JSON-compatible values using deep structural equality.
 */
export function isJsonEquivalent(a: unknown, b: unknown): boolean {
  return isDeepStrictEqual(a, b);
}

/**
 * Triggers codex embedding refresh when embedding dependencies are available.
 */
export function triggerCodexEmbeddingRefreshSafely(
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
export async function recordChangelogEntrySafely(
  input: {
    codexEntryId: string;
    changeType: "created" | "updated" | "archived";
    fieldName?: string | null;
    oldValue?: unknown | null;
    newValue?: unknown | null;
    confirmedByAuthor?: boolean;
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
