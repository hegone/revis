import type { AuthenticatedUser } from "@/core/auth/auth-session";
import type { ActionResult, ApiError } from "@/core/types/api-error";
import type {
  CodexCategory,
  CodexEntry,
  CodexEntryLinkWithDetails,
  CodexSearchResult,
  CodexStatus,
} from "@/core/types/codex";
import { logger } from "@/core/utils/logger";
import { getRelationPreset } from "@/features/codex/relations/relation-presets";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof import("@/core/db/supabase/server").createServerSupabaseClient>
>;

const MAX_TEXT_CHUNK_CHARACTERS = 8_000;
const EMBEDDING_REFRESH_MAX_ENTRIES_PER_REQUEST = 100;
const EMBEDDING_REFRESH_BATCH_SIZE = 20;

type CodexEntryReadRepository = {
  getCodexEntryByIdForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    entryId: string,
  ) => Promise<CodexEntry | null>;
};

type CodexEntryLinksReadRepository = {
  listForEntryWithDetails: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    entryId: string,
  ) => Promise<CodexEntryLinkWithDetails[]>;
};

type CodexEntryListRepository = {
  countCodexEntriesForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
  ) => Promise<number>;
  listCodexEntriesForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    options?: { limit?: number },
  ) => Promise<CodexEntry[]>;
};

type CodexEmbeddingsWriteRepository = {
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

type CodexEmbeddingsSearchRepository = {
  hybridSearchForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    queryEmbedding: number[],
    keywordQuery: string,
    options?: {
      category?: CodexCategory;
      status?: CodexStatus;
      limit?: number;
      threshold?: number;
    },
  ) => Promise<CodexSearchResult[]>;
};

type SingleEmbeddingClient = {
  generateEmbedding: (text: string) => Promise<number[]>;
};

type BatchEmbeddingClient = SingleEmbeddingClient & {
  generateEmbeddings: (texts: string[]) => Promise<number[][]>;
};

function createUnexpectedError(): ApiError {
  return {
    code: "UNEXPECTED_ERROR",
    message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
  };
}

function createEmbeddingRefreshLimitExceededError(): ApiError {
  return {
    code: "EMBEDDING_REFRESH_LIMIT_EXCEEDED",
    message:
      "한 번에 갱신할 수 있는 설정 수를 초과했습니다. 설정을 줄인 뒤 다시 시도해주세요.",
  };
}

/**
 * Prepares one embedding text chunk from a codex entry.
 */
export function prepareTextChunkForEmbedding(
  entry: CodexEntry,
  links?: CodexEntryLinkWithDetails[],
): string {
  let chunk = "";
  let remainingCharacters = MAX_TEXT_CHUNK_CHARACTERS;

  const appendLine = (rawLine: string): boolean => {
    const line = rawLine.trim();
    if (line.length === 0) {
      return true;
    }

    const separatorLength = chunk.length === 0 ? 0 : 1;
    if (remainingCharacters <= separatorLength) {
      return false;
    }

    const availableForLine = remainingCharacters - separatorLength;
    const nextSegment = line.slice(0, availableForLine);
    chunk = separatorLength === 1 ? `${chunk}\n${nextSegment}` : nextSegment;
    remainingCharacters -= separatorLength + nextSegment.length;

    return nextSegment.length === line.length;
  };

  if (!appendLine(entry.name)) {
    return chunk;
  }

  if (entry.description && !appendLine(entry.description)) {
    return chunk;
  }

  for (const [key, value] of Object.entries(entry.attributes)) {
    if (value === null || value === undefined) {
      continue;
    }

    let normalizedLine = "";
    if (Array.isArray(value)) {
      const normalizedItems = value
        .map((item) => {
          if (item === null || item === undefined) {
            return "";
          }

          if (typeof item === "object") {
            return JSON.stringify(item);
          }

          return String(item).trim();
        })
        .filter((item) => item.length > 0)
        .join(", ");
      if (normalizedItems.length > 0) {
        normalizedLine = `${key}: ${normalizedItems}`;
      }
    } else if (typeof value === "object") {
      normalizedLine = `${key}: ${JSON.stringify(value)}`;
    } else {
      const normalizedValue = String(value).trim();
      if (normalizedValue.length > 0) {
        normalizedLine = `${key}: ${normalizedValue}`;
      }
    }

    if (normalizedLine.length > 0 && !appendLine(normalizedLine)) {
      return chunk;
    }
  }

  for (const speechSample of entry.speechSamples) {
    if (!appendLine(speechSample)) {
      break;
    }
  }

  if (links && links.length > 0) {
    for (const link of links) {
      const isOutgoing = link.fromEntryId === entry.id;
      const targetName = isOutgoing ? link.toEntry.name : link.fromEntry.name;
      const preset = getRelationPreset(link.presetKey);
      const label = isOutgoing ? preset.label : preset.reverseLabel;

      let sentence = `${entry.name}의 ${label}: ${targetName}`;

      const metaParts: string[] = [];
      for (const field of preset.propertyFields) {
        const value = link.properties[field.key];
        if (value !== undefined && value !== null) {
          metaParts.push(`${field.label}: ${String(value)}`);
        }
      }
      if (metaParts.length > 0) {
        sentence += ` (${metaParts.join(", ")})`;
      }

      if (!appendLine(sentence)) break;
    }
  }

  return chunk;
}

/**
 * Generates and stores one codex embedding for the target entry.
 */
export async function generateAndStoreEmbeddingForEntry(
  input: {
    workId: string;
    entryId: string;
  },
  context: {
    supabaseClient: ServerSupabaseClient;
    user: AuthenticatedUser;
    codexRepository: CodexEntryReadRepository;
    entryLinksRepository?: CodexEntryLinksReadRepository;
    embeddingsRepository: CodexEmbeddingsWriteRepository;
    embeddingClient: SingleEmbeddingClient;
  },
): Promise<void> {
  const entrySnapshot = await context.codexRepository.getCodexEntryByIdForWork(
    context.supabaseClient,
    input.workId,
    input.entryId,
  );

  if (!entrySnapshot) {
    throw new Error("CODEX_ENTRY_NOT_FOUND_FOR_EMBEDDING");
  }

  const links = context.entryLinksRepository
    ? await context.entryLinksRepository.listForEntryWithDetails(
        context.supabaseClient,
        input.workId,
        input.entryId,
      )
    : undefined;

  const textChunk = prepareTextChunkForEmbedding(entrySnapshot, links);
  const embedding = await context.embeddingClient.generateEmbedding(textChunk);

  // Guard against out-of-order background refreshes overwriting newer entry revisions.
  const didUpsert = await context.embeddingsRepository.upsertEmbeddingForEntryIfEntryUpdatedAtMatches(
    context.supabaseClient,
    input.workId,
    input.entryId,
    entrySnapshot.updatedAt,
    textChunk,
    embedding,
  );

  if (!didUpsert) {
    logger.info("codex_search_service.embedding_refresh.skipped_stale_snapshot", {
      userId: context.user.id,
      workId: input.workId,
      codexEntryId: input.entryId,
      snapshotUpdatedAt: entrySnapshot.updatedAt,
    });
    return;
  }
}

/**
 * Runs semantic + keyword hybrid search for one work.
 */
export async function semanticSearchCodexForWorkForUser(
  input: {
    workId: string;
    query: string;
    category?: CodexCategory;
    status?: CodexStatus;
    limit: number;
    threshold: number;
  },
  context: {
    supabaseClient: ServerSupabaseClient;
    user: AuthenticatedUser;
    embeddingsRepository: CodexEmbeddingsSearchRepository;
    embeddingClient: SingleEmbeddingClient;
  },
): Promise<ActionResult<{ entries: CodexSearchResult[] }>> {
  try {
    const queryEmbedding = await context.embeddingClient.generateEmbedding(input.query);
    const entries = await context.embeddingsRepository.hybridSearchForWork(
      context.supabaseClient,
      input.workId,
      queryEmbedding,
      input.query,
      {
        category: input.category,
        status: input.status,
        limit: input.limit,
        threshold: input.threshold,
      },
    );

    return {
      success: true,
      data: { entries },
    };
  } catch (error: unknown) {
    logger.error(
      "codex_search_service.semantic_search.failed",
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
 * Rebuilds embeddings for all codex entries in one work.
 */
export async function refreshCodexEmbeddingsForWorkForUser(
  input: { workId: string },
  context: {
    supabaseClient: ServerSupabaseClient;
    user: AuthenticatedUser;
    codexRepository: CodexEntryReadRepository & CodexEntryListRepository;
    embeddingsRepository: CodexEmbeddingsWriteRepository;
    embeddingClient: BatchEmbeddingClient;
  },
): Promise<ActionResult<{ refreshedCount: number }>> {
  try {
    let refreshedCount = 0;
    const entryCount = await context.codexRepository.countCodexEntriesForWork(
      context.supabaseClient,
      input.workId,
    );

    // Guard one-shot refresh size to avoid serverless timeout/cost spikes.
    if (entryCount > EMBEDDING_REFRESH_MAX_ENTRIES_PER_REQUEST) {
      logger.warn("codex_search_service.refresh_embeddings.limit_exceeded", {
        userId: context.user.id,
        workId: input.workId,
        entryCount,
        maxEntriesPerRequest: EMBEDDING_REFRESH_MAX_ENTRIES_PER_REQUEST,
      });
      return {
        success: false,
        error: createEmbeddingRefreshLimitExceededError(),
      };
    }

    const entries = await context.codexRepository.listCodexEntriesForWork(
      context.supabaseClient,
      input.workId,
      { limit: EMBEDDING_REFRESH_MAX_ENTRIES_PER_REQUEST + 1 },
    );

    if (entries.length > EMBEDDING_REFRESH_MAX_ENTRIES_PER_REQUEST) {
      logger.warn("codex_search_service.refresh_embeddings.limit_exceeded_after_fetch", {
        userId: context.user.id,
        workId: input.workId,
        fetchedEntryCount: entries.length,
        maxEntriesPerRequest: EMBEDDING_REFRESH_MAX_ENTRIES_PER_REQUEST,
      });
      return {
        success: false,
        error: createEmbeddingRefreshLimitExceededError(),
      };
    }

    // Batch embedding requests to reduce outbound API round-trips.
    for (let startIndex = 0; startIndex < entries.length; startIndex += EMBEDDING_REFRESH_BATCH_SIZE) {
      const batchEntries = entries.slice(
        startIndex,
        startIndex + EMBEDDING_REFRESH_BATCH_SIZE,
      );
      // Batch refresh omits link data to avoid N+1 queries per entry.
      // Individual link CUD operations trigger per-entry refresh with links included.
      const batchTextChunks = batchEntries.map((entry) => prepareTextChunkForEmbedding(entry));
      const batchEmbeddings = await context.embeddingClient.generateEmbeddings(
        batchTextChunks,
      );

      if (batchEmbeddings.length !== batchEntries.length) {
        throw new Error("EMBEDDING_REFRESH_BATCH_SIZE_MISMATCH");
      }

      const upsertResults = await Promise.all(
        batchEntries.map(async (batchEntry, index) => {
          const latestEntry = await context.codexRepository.getCodexEntryByIdForWork(
            context.supabaseClient,
            input.workId,
            batchEntry.id,
          );

          if (!latestEntry) {
            logger.info("codex_search_service.refresh_embeddings.skipped_deleted", {
              userId: context.user.id,
              workId: input.workId,
              codexEntryId: batchEntry.id,
            });
            return false;
          }

          if (latestEntry.updatedAt !== batchEntry.updatedAt) {
            logger.info("codex_search_service.refresh_embeddings.skipped_stale_snapshot", {
              userId: context.user.id,
              workId: input.workId,
              codexEntryId: batchEntry.id,
              snapshotUpdatedAt: batchEntry.updatedAt,
              latestUpdatedAt: latestEntry.updatedAt,
            });
            return false;
          }

          const didUpsert = await context.embeddingsRepository.upsertEmbeddingForEntryIfEntryUpdatedAtMatches(
            context.supabaseClient,
            input.workId,
            batchEntry.id,
            batchEntry.updatedAt,
            batchTextChunks[index],
            batchEmbeddings[index],
          );

          if (!didUpsert) {
            logger.info("codex_search_service.refresh_embeddings.skipped_stale_during_write", {
              userId: context.user.id,
              workId: input.workId,
              codexEntryId: batchEntry.id,
              expectedUpdatedAt: batchEntry.updatedAt,
            });
            return false;
          }

          return true;
        }),
      );
      refreshedCount += upsertResults.filter(Boolean).length;
    }

    return {
      success: true,
      data: {
        refreshedCount,
      },
    };
  } catch (error: unknown) {
    logger.error(
      "codex_search_service.refresh_embeddings.failed",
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
 * Runs embedding refresh in background and swallows errors by logging only.
 */
export function triggerEmbeddingRefreshForEntryInBackground(
  input: {
    workId: string;
    entryId: string;
  },
  context: {
    supabaseClient: ServerSupabaseClient;
    user: AuthenticatedUser;
    codexRepository: CodexEntryReadRepository;
    entryLinksRepository?: CodexEntryLinksReadRepository;
    embeddingsRepository: CodexEmbeddingsWriteRepository;
    embeddingClient: SingleEmbeddingClient;
  },
): void {
  const refreshPromise = generateAndStoreEmbeddingForEntry(input, context).catch((error: unknown) => {
    logger.warn(
      "codex_search_service.embedding_refresh.background_failed",
      { userId: context.user.id, workId: input.workId, codexEntryId: input.entryId },
      error,
    );
  });

  // In Next.js serverless runtimes, bind best-effort background work to request lifecycle when possible.
  const requestContextSymbol = Symbol.for("@next/request-context");
  const requestContext = Reflect.get(globalThis, requestContextSymbol) as
    | {
        get?: () =>
          | {
              waitUntil?: (promise: Promise<unknown>) => void;
            }
          | undefined;
      }
    | undefined;
  const waitUntil = requestContext?.get?.()?.waitUntil;

  if (typeof waitUntil === "function") {
    waitUntil(refreshPromise);
    return;
  }

  void refreshPromise;
}
