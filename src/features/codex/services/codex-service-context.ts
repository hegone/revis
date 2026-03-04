import type { AuthenticatedUser } from "@/core/auth/auth-session";
import type { CodexChangelog, CodexEntry } from "@/core/types/codex";
import type { UserPlan } from "@/core/types/work";

export type ServerSupabaseClient = Awaited<
  ReturnType<typeof import("@/core/db/supabase/server").createServerSupabaseClient>
>;

export type UsersRepository = {
  getUserPlanById: (
    supabaseClient: ServerSupabaseClient,
    userId: string,
  ) => Promise<UserPlan | null>;
};

export type CodexRepository = {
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

export type ChangelogRepository = {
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

export type CodexEmbeddingsRepository = {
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

export type EmbeddingClient = {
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
  embeddingsRepository?: CodexEmbeddingsRepository;
  embeddingClient?: EmbeddingClient;
}
