import { z } from "zod";
import {
  codexEmbeddingRecordSchema,
  codexEntryRecordSchema,
  codexSearchMatchSourceSchema,
  type CodexCategory,
  type CodexEmbedding,
  type CodexSearchResult,
  type CodexStatus,
} from "@/core/types/codex";
import { createRepositoryError } from "@/core/db/create-repository-error";
import { RepositoryError } from "@/core/db/repository-error";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof import("@/core/db/supabase/server").createServerSupabaseClient>
>;

const codexSearchRowSchema = z.object({
  id: z.string().uuid(),
  work_id: z.string().uuid(),
  category: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  attributes: z.record(z.string(), z.unknown()),
  speech_samples: z.array(z.string()),
  status: z.string(),
  first_episode: z.number().int().nullable(),
  last_episode: z.number().int().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
  relevance_score: z.number(),
  match_source: codexSearchMatchSourceSchema,
});

function formatEmbeddingVector(embedding: number[]): string {
  return `[${embedding.join(",")}]`;
}

function mapEmbeddingRow(record: z.infer<typeof codexEmbeddingRecordSchema>): CodexEmbedding {
  return {
    id: record.id,
    codexEntryId: record.codex_entry_id,
    workId: record.work_id,
    textChunk: record.text_chunk,
    embedding: record.embedding,
    createdAt: record.created_at,
  };
}

function mapSearchRow(record: z.infer<typeof codexSearchRowSchema>): CodexSearchResult {
  const parsedEntry = codexEntryRecordSchema.safeParse({
    id: record.id,
    work_id: record.work_id,
    category: record.category,
    name: record.name,
    description: record.description,
    attributes: record.attributes,
    speech_samples: record.speech_samples,
    status: record.status,
    first_episode: record.first_episode,
    last_episode: record.last_episode,
    created_at: record.created_at,
    updated_at: record.updated_at,
  });

  if (!parsedEntry.success) {
    throw new RepositoryError(
      "CODEX_EMBEDDINGS_SEARCH_ENTRY_PARSE_FAILED",
      "시맨틱 검색 결과 파싱에 실패했습니다.",
    );
  }

  return {
    id: parsedEntry.data.id,
    workId: parsedEntry.data.work_id,
    category: parsedEntry.data.category,
    name: parsedEntry.data.name,
    description: parsedEntry.data.description,
    attributes: parsedEntry.data.attributes,
    speechSamples: parsedEntry.data.speech_samples,
    status: parsedEntry.data.status,
    firstEpisode: parsedEntry.data.first_episode,
    lastEpisode: parsedEntry.data.last_episode,
    createdAt: parsedEntry.data.created_at,
    updatedAt: parsedEntry.data.updated_at,
    relevanceScore: Math.max(0, Math.min(1, record.relevance_score)),
    matchSource: record.match_source,
  };
}

/**
 * Represents data-layer operations for codex embeddings and semantic search.
 */
export interface CodexEmbeddingsRepository {
  upsertEmbeddingForEntry: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    entryId: string,
    textChunk: string,
    embedding: number[],
  ) => Promise<CodexEmbedding>;
  upsertEmbeddingForEntryIfEntryUpdatedAtMatches: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    entryId: string,
    expectedEntryUpdatedAt: string,
    textChunk: string,
    embedding: number[],
  ) => Promise<boolean>;
  deleteEmbeddingsForEntry: (
    supabaseClient: ServerSupabaseClient,
    entryId: string,
  ) => Promise<void>;
  vectorSearchForWork: (
    supabaseClient: ServerSupabaseClient,
    workId: string,
    queryEmbedding: number[],
    options?: {
      category?: CodexCategory;
      status?: CodexStatus;
      limit?: number;
      threshold?: number;
    },
  ) => Promise<CodexSearchResult[]>;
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
}

/**
 * Provides repository methods for codex embeddings CRUD and search.
 */
export const codexEmbeddingsRepository: CodexEmbeddingsRepository = {
  async upsertEmbeddingForEntry(supabaseClient, workId, entryId, textChunk, embedding) {
    const { data, error } = await supabaseClient
      .from("codex_embeddings")
      .upsert(
        {
          codex_entry_id: entryId,
          work_id: workId,
          text_chunk: textChunk,
          embedding: formatEmbeddingVector(embedding),
        },
        {
          onConflict: "codex_entry_id",
        },
      )
      .select("*")
      .single();

    if (error) {
      throw createRepositoryError(
        "CODEX_EMBEDDINGS_UPSERT_FAILED",
        "임베딩을 저장하지 못했습니다.",
        error,
      );
    }

    const parsedEmbedding = codexEmbeddingRecordSchema.safeParse(data);
    if (!parsedEmbedding.success) {
      throw new RepositoryError(
        "CODEX_EMBEDDINGS_UPSERT_PARSE_FAILED",
        "임베딩 저장 응답 파싱에 실패했습니다.",
      );
    }

    return mapEmbeddingRow(parsedEmbedding.data);
  },

  async upsertEmbeddingForEntryIfEntryUpdatedAtMatches(
    supabaseClient,
    workId,
    entryId,
    expectedEntryUpdatedAt,
    textChunk,
    embedding,
  ) {
    const { data, error } = await supabaseClient.rpc(
      "upsert_codex_embedding_for_entry_if_fresh",
      {
        input_work_id: workId,
        input_codex_entry_id: entryId,
        input_expected_entry_updated_at: expectedEntryUpdatedAt,
        input_text_chunk: textChunk,
        input_embedding: formatEmbeddingVector(embedding),
      },
    );

    if (error) {
      throw createRepositoryError(
        "CODEX_EMBEDDINGS_CONDITIONAL_UPSERT_FAILED",
        "임베딩 조건부 저장에 실패했습니다.",
        error,
      );
    }

    if (typeof data !== "boolean") {
      throw new RepositoryError(
        "CODEX_EMBEDDINGS_CONDITIONAL_UPSERT_PARSE_FAILED",
        "임베딩 조건부 저장 응답 파싱에 실패했습니다.",
      );
    }

    return data;
  },

  async deleteEmbeddingsForEntry(supabaseClient, entryId) {
    const { error } = await supabaseClient
      .from("codex_embeddings")
      .delete()
      .eq("codex_entry_id", entryId);

    if (error) {
      throw createRepositoryError(
        "CODEX_EMBEDDINGS_DELETE_FAILED",
        "임베딩을 삭제하지 못했습니다.",
        error,
      );
    }
  },

  async vectorSearchForWork(supabaseClient, workId, queryEmbedding, options) {
    const { data, error } = await supabaseClient.rpc(
      "search_codex_entries_by_vector_for_work",
      {
        input_work_id: workId,
        input_query_embedding: formatEmbeddingVector(queryEmbedding),
        input_category: options?.category ?? null,
        input_status: options?.status ?? null,
        input_limit: options?.limit ?? 20,
        input_threshold: options?.threshold ?? 0.3,
      },
    );

    if (error) {
      throw createRepositoryError(
        "CODEX_VECTOR_SEARCH_FAILED",
        "벡터 검색에 실패했습니다.",
        error,
      );
    }

    const parsedRows = codexSearchRowSchema.array().safeParse(data ?? []);
    if (!parsedRows.success) {
      throw new RepositoryError(
        "CODEX_VECTOR_SEARCH_PARSE_FAILED",
        "벡터 검색 응답 파싱에 실패했습니다.",
      );
    }

    return parsedRows.data.map(mapSearchRow);
  },

  async hybridSearchForWork(supabaseClient, workId, queryEmbedding, keywordQuery, options) {
    const { data, error } = await supabaseClient.rpc(
      "search_codex_entries_hybrid_for_work",
      {
        input_work_id: workId,
        input_query_embedding: formatEmbeddingVector(queryEmbedding),
        input_keyword_query: keywordQuery,
        input_category: options?.category ?? null,
        input_status: options?.status ?? null,
        input_limit: options?.limit ?? 20,
        input_threshold: options?.threshold ?? 0.3,
      },
    );

    if (error) {
      throw createRepositoryError(
        "CODEX_HYBRID_SEARCH_FAILED",
        "하이브리드 검색에 실패했습니다.",
        error,
      );
    }

    const parsedRows = codexSearchRowSchema.array().safeParse(data ?? []);
    if (!parsedRows.success) {
      throw new RepositoryError(
        "CODEX_HYBRID_SEARCH_PARSE_FAILED",
        "하이브리드 검색 응답 파싱에 실패했습니다.",
      );
    }

    return parsedRows.data.map(mapSearchRow);
  },
};
