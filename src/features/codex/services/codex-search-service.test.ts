import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CodexEntry, CodexSearchResult } from "@/core/types/codex";
import {
  generateAndStoreEmbeddingForEntry,
  prepareTextChunkForEmbedding,
  refreshCodexEmbeddingsForWorkForUser,
  semanticSearchCodexForWorkForUser,
  triggerEmbeddingRefreshForEntryInBackground,
} from "@/features/codex/services/codex-search-service";

describe("codex search service", () => {
  const supabaseClient = {} as never;
  const user = { id: "3f8608dc-17ce-4219-974f-d5cb74e6f55e", email: "test@example.com" };
  const baseEntry: CodexEntry = {
    id: "8d7d7c52-ae97-4c73-9d3a-7759ed600b31",
    workId: "ea44b0e5-7a3a-4e54-8ca3-8b5d6c6d7d65",
    category: "character",
    name: "김도현",
    description: "냉소적이지만 책임감이 강하다.",
    attributes: {
      appearance: "검은 머리",
      personality: "냉소적",
    },
    speechSamples: ["그건 내가 처리하지."],
    status: "confirmed",
    firstEpisode: 1,
    lastEpisode: null,
    createdAt: "2026-03-01T00:00:00.000Z",
    updatedAt: "2026-03-01T00:00:00.000Z",
  };

  const codexRepository = {
    countCodexEntriesForWork: vi.fn(),
    getCodexEntryByIdForWork: vi.fn(),
    listCodexEntriesForWork: vi.fn(),
  };

  const embeddingsRepository = {
    upsertEmbeddingForEntry: vi.fn(),
    upsertEmbeddingForEntryIfEntryUpdatedAtMatches: vi.fn(),
    hybridSearchForWork: vi.fn(),
  };

  const embeddingClient = {
    generateEmbedding: vi.fn(),
    generateEmbeddings: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("builds embedding text chunk from codex entry fields", () => {
    const chunk = prepareTextChunkForEmbedding(baseEntry);

    expect(chunk).toContain("김도현");
    expect(chunk).toContain("냉소적이지만 책임감이 강하다.");
    expect(chunk).toContain("appearance: 검은 머리");
    expect(chunk).toContain("그건 내가 처리하지.");
  });

  it("includes relation context lines in embedding chunk when links are provided", () => {
    const chunk = prepareTextChunkForEmbedding(baseEntry, [
      {
        id: "8aee0b9a-3f01-4e5b-b5c4-94f1c7249e6d",
        workId: baseEntry.workId,
        presetKey: "belongs_to",
        fromEntryId: baseEntry.id,
        toEntryId: "8a8601f1-46bc-4a67-8a5d-3d733dc51b67",
        properties: { role: "두목" },
        description: null,
        startEpisode: null,
        endEpisode: null,
        source: "author",
        suggestionId: null,
        createdAt: "2026-03-01T00:00:00.000Z",
        updatedAt: "2026-03-01T00:00:00.000Z",
        fromEntry: { id: baseEntry.id, name: baseEntry.name, category: baseEntry.category },
        toEntry: { id: "8a8601f1-46bc-4a67-8a5d-3d733dc51b67", name: "활빈당", category: "organization" },
      },
      {
        id: "e3aaad8c-0308-4a19-9e4e-3b5c9f4d5e5e",
        workId: baseEntry.workId,
        presetKey: "belongs_to",
        fromEntryId: "8a8601f1-46bc-4a67-8a5d-3d733dc51b67",
        toEntryId: baseEntry.id,
        properties: {},
        description: null,
        startEpisode: null,
        endEpisode: null,
        source: "author",
        suggestionId: null,
        createdAt: "2026-03-01T00:00:00.000Z",
        updatedAt: "2026-03-01T00:00:00.000Z",
        fromEntry: { id: "8a8601f1-46bc-4a67-8a5d-3d733dc51b67", name: "활빈당", category: "organization" },
        toEntry: { id: baseEntry.id, name: baseEntry.name, category: baseEntry.category },
      },
    ]);

    expect(chunk).toContain("김도현의 소속: 활빈당");
    expect(chunk).toContain("직책: 두목");
    expect(chunk).toContain("김도현의 구성원: 활빈당");
  });

  it("serializes object items inside attribute arrays in embedding chunk", () => {
    const chunk = prepareTextChunkForEmbedding({
      ...baseEntry,
      attributes: {
        traits: [{ key: "충성", level: 3 }, { key: "의심", level: 1 }],
      },
    });

    expect(chunk).toContain('traits: {"key":"충성","level":3}, {"key":"의심","level":1}');
    expect(chunk).not.toContain("[object Object]");
  });

  it("caps prepared embedding text chunk length to 8,000 characters", () => {
    const chunk = prepareTextChunkForEmbedding({
      ...baseEntry,
      description: "가".repeat(20_000),
    });

    expect(chunk.length).toBe(8_000);
  });

  it("loads one entry, generates embedding, and upserts it", async () => {
    vi.mocked(codexRepository.getCodexEntryByIdForWork).mockResolvedValue(baseEntry);
    vi.mocked(embeddingClient.generateEmbedding).mockResolvedValue(
      Array.from({ length: 1536 }, () => 0.1),
    );
    vi.mocked(embeddingsRepository.upsertEmbeddingForEntryIfEntryUpdatedAtMatches).mockResolvedValue(
      true,
    );

    await generateAndStoreEmbeddingForEntry(
      {
        workId: baseEntry.workId,
        entryId: baseEntry.id,
      },
      {
        supabaseClient,
        user,
        codexRepository,
        embeddingsRepository,
        embeddingClient,
      },
    );

    expect(embeddingClient.generateEmbedding).toHaveBeenCalledTimes(1);
    expect(embeddingsRepository.upsertEmbeddingForEntryIfEntryUpdatedAtMatches).toHaveBeenCalledWith(
      supabaseClient,
      baseEntry.workId,
      baseEntry.id,
      baseEntry.updatedAt,
      expect.any(String),
      expect.any(Array),
    );
  });

  it("skips embedding upsert when entry snapshot becomes stale during generation", async () => {
    vi.mocked(codexRepository.getCodexEntryByIdForWork).mockResolvedValue(baseEntry);
    vi.mocked(embeddingClient.generateEmbedding).mockResolvedValue(
      Array.from({ length: 1536 }, () => 0.1),
    );
    vi.mocked(embeddingsRepository.upsertEmbeddingForEntryIfEntryUpdatedAtMatches).mockResolvedValue(
      false,
    );

    await generateAndStoreEmbeddingForEntry(
      {
        workId: baseEntry.workId,
        entryId: baseEntry.id,
      },
      {
        supabaseClient,
        user,
        codexRepository,
        embeddingsRepository,
        embeddingClient,
      },
    );

    expect(codexRepository.getCodexEntryByIdForWork).toHaveBeenCalledTimes(1);
    expect(embeddingClient.generateEmbedding).toHaveBeenCalledTimes(1);
    expect(embeddingsRepository.upsertEmbeddingForEntryIfEntryUpdatedAtMatches).toHaveBeenCalledTimes(
      1,
    );
  });

  it("returns semantic search results from hybrid repository response", async () => {
    const searchResult: CodexSearchResult = {
      ...baseEntry,
      relevanceScore: 0.88,
      matchSource: "both",
    };
    vi.mocked(embeddingClient.generateEmbedding).mockResolvedValue(
      Array.from({ length: 1536 }, () => 0.2),
    );
    vi.mocked(embeddingsRepository.hybridSearchForWork).mockResolvedValue([searchResult]);

    const result = await semanticSearchCodexForWorkForUser(
      {
        workId: baseEntry.workId,
        query: "냉소적인 검사",
        limit: 20,
        threshold: 0.3,
      },
      {
        supabaseClient,
        user,
        embeddingsRepository,
        embeddingClient,
      },
    );

    expect(result).toEqual({
      success: true,
      data: { entries: [searchResult] },
    });
    expect(embeddingsRepository.hybridSearchForWork).toHaveBeenCalledWith(
      supabaseClient,
      baseEntry.workId,
      expect.any(Array),
      "냉소적인 검사",
      {
        category: undefined,
        status: undefined,
        limit: 20,
        threshold: 0.3,
      },
    );
  });

  it("returns empty entries when hybrid search has no match", async () => {
    vi.mocked(embeddingClient.generateEmbedding).mockResolvedValue(
      Array.from({ length: 1536 }, () => 0.2),
    );
    vi.mocked(embeddingsRepository.hybridSearchForWork).mockResolvedValue([]);

    const result = await semanticSearchCodexForWorkForUser(
      {
        workId: baseEntry.workId,
        query: "존재하지 않는 키워드",
        limit: 20,
        threshold: 0.3,
      },
      {
        supabaseClient,
        user,
        embeddingsRepository,
        embeddingClient,
      },
    );

    expect(result).toEqual({
      success: true,
      data: { entries: [] },
    });
  });

  it("refreshes embeddings for all entries in one work", async () => {
    vi.mocked(codexRepository.countCodexEntriesForWork).mockResolvedValue(1);
    vi.mocked(codexRepository.listCodexEntriesForWork).mockResolvedValue([baseEntry]);
    vi.mocked(codexRepository.getCodexEntryByIdForWork).mockResolvedValue(baseEntry);
    vi.mocked(embeddingClient.generateEmbeddings).mockResolvedValue([
      Array.from({ length: 1536 }, () => 0.2),
    ]);
    vi.mocked(embeddingsRepository.upsertEmbeddingForEntryIfEntryUpdatedAtMatches).mockResolvedValue(
      true,
    );

    const result = await refreshCodexEmbeddingsForWorkForUser(
      {
        workId: baseEntry.workId,
      },
      {
        supabaseClient,
        user,
        codexRepository,
        embeddingsRepository,
        embeddingClient,
      },
    );

    expect(result).toEqual({
      success: true,
      data: { refreshedCount: 1 },
    });
    expect(codexRepository.countCodexEntriesForWork).toHaveBeenCalledWith(
      supabaseClient,
      baseEntry.workId,
    );
    expect(embeddingClient.generateEmbeddings).toHaveBeenCalledWith([expect.any(String)]);
  });

  it("starts all batch upserts in parallel within one batch", async () => {
    const secondEntry: CodexEntry = {
      ...baseEntry,
      id: "df93644a-ac1f-4fdd-9955-6f85fece5c06",
      name: "박유진",
    };

    vi.mocked(codexRepository.countCodexEntriesForWork).mockResolvedValue(2);
    vi.mocked(codexRepository.listCodexEntriesForWork).mockResolvedValue([baseEntry, secondEntry]);
    vi.mocked(codexRepository.getCodexEntryByIdForWork).mockImplementation(
      async (_supabaseClient, _workId, entryId) =>
        entryId === secondEntry.id ? secondEntry : baseEntry,
    );
    vi.mocked(embeddingClient.generateEmbeddings).mockResolvedValue([
      Array.from({ length: 1536 }, () => 0.2),
      Array.from({ length: 1536 }, () => 0.3),
    ]);

    const pendingResolves: Array<() => void> = [];
    vi.mocked(embeddingsRepository.upsertEmbeddingForEntryIfEntryUpdatedAtMatches).mockImplementation(
      () =>
        new Promise((resolve) => {
          pendingResolves.push(() => resolve(true));
        }),
    );

    const refreshPromise = refreshCodexEmbeddingsForWorkForUser(
      {
        workId: baseEntry.workId,
      },
      {
        supabaseClient,
        user,
        codexRepository,
        embeddingsRepository,
        embeddingClient,
      },
    );

    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(embeddingsRepository.upsertEmbeddingForEntryIfEntryUpdatedAtMatches).toHaveBeenCalledTimes(
      2,
    );

    for (const resolvePending of pendingResolves) {
      resolvePending();
    }

    await expect(refreshPromise).resolves.toEqual({
      success: true,
      data: { refreshedCount: 2 },
    });
  });

  it("skips bulk refresh upsert when entry changed during refresh", async () => {
    const refreshedEntry: CodexEntry = {
      ...baseEntry,
      updatedAt: "2026-03-02T00:00:00.000Z",
      description: "새 설명",
    };

    vi.mocked(codexRepository.countCodexEntriesForWork).mockResolvedValue(1);
    vi.mocked(codexRepository.listCodexEntriesForWork).mockResolvedValue([baseEntry]);
    vi.mocked(codexRepository.getCodexEntryByIdForWork).mockResolvedValue(refreshedEntry);
    vi.mocked(embeddingsRepository.upsertEmbeddingForEntryIfEntryUpdatedAtMatches).mockResolvedValue(
      true,
    );
    vi.mocked(embeddingClient.generateEmbeddings).mockResolvedValue([
      Array.from({ length: 1536 }, () => 0.2),
    ]);

    const result = await refreshCodexEmbeddingsForWorkForUser(
      {
        workId: baseEntry.workId,
      },
      {
        supabaseClient,
        user,
        codexRepository,
        embeddingsRepository,
        embeddingClient,
      },
    );

    expect(result).toEqual({
      success: true,
      data: { refreshedCount: 0 },
    });
    expect(
      embeddingsRepository.upsertEmbeddingForEntryIfEntryUpdatedAtMatches,
    ).not.toHaveBeenCalled();
  });

  it("returns limit error when fetched entries exceed cap after pre-count check", async () => {
    const overLimitEntries = Array.from({ length: 101 }, (_, index) => ({
      ...baseEntry,
      id: `entry-${index.toString().padStart(3, "0")}`,
    }));

    vi.mocked(codexRepository.countCodexEntriesForWork).mockResolvedValue(100);
    vi.mocked(codexRepository.listCodexEntriesForWork).mockResolvedValue(overLimitEntries);

    const result = await refreshCodexEmbeddingsForWorkForUser(
      {
        workId: baseEntry.workId,
      },
      {
        supabaseClient,
        user,
        codexRepository,
        embeddingsRepository,
        embeddingClient,
      },
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "EMBEDDING_REFRESH_LIMIT_EXCEEDED",
        message:
          "한 번에 갱신할 수 있는 설정 수를 초과했습니다. 설정을 줄인 뒤 다시 시도해주세요.",
      },
    });
    expect(codexRepository.listCodexEntriesForWork).toHaveBeenCalledWith(
      supabaseClient,
      baseEntry.workId,
      { limit: 101 },
    );
    expect(embeddingClient.generateEmbeddings).not.toHaveBeenCalled();
  });

  it("does not count refresh when revision-guarded write is skipped", async () => {
    vi.mocked(codexRepository.countCodexEntriesForWork).mockResolvedValue(1);
    vi.mocked(codexRepository.listCodexEntriesForWork).mockResolvedValue([baseEntry]);
    vi.mocked(codexRepository.getCodexEntryByIdForWork).mockResolvedValue(baseEntry);
    vi.mocked(embeddingClient.generateEmbeddings).mockResolvedValue([
      Array.from({ length: 1536 }, () => 0.2),
    ]);
    vi.mocked(embeddingsRepository.upsertEmbeddingForEntryIfEntryUpdatedAtMatches).mockResolvedValue(
      false,
    );

    const result = await refreshCodexEmbeddingsForWorkForUser(
      {
        workId: baseEntry.workId,
      },
      {
        supabaseClient,
        user,
        codexRepository,
        embeddingsRepository,
        embeddingClient,
      },
    );

    expect(result).toEqual({
      success: true,
      data: { refreshedCount: 0 },
    });
  });

  it("returns limit error when refresh target exceeds allowed size", async () => {
    vi.mocked(codexRepository.countCodexEntriesForWork).mockResolvedValue(101);

    const result = await refreshCodexEmbeddingsForWorkForUser(
      {
        workId: baseEntry.workId,
      },
      {
        supabaseClient,
        user,
        codexRepository,
        embeddingsRepository,
        embeddingClient,
      },
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "EMBEDDING_REFRESH_LIMIT_EXCEEDED",
        message:
          "한 번에 갱신할 수 있는 설정 수를 초과했습니다. 설정을 줄인 뒤 다시 시도해주세요.",
      },
    });
    expect(codexRepository.listCodexEntriesForWork).not.toHaveBeenCalled();
    expect(embeddingClient.generateEmbeddings).not.toHaveBeenCalled();
  });

  it("uses waitUntil from request context for background refresh when available", async () => {
    vi.mocked(codexRepository.getCodexEntryByIdForWork).mockResolvedValue(baseEntry);
    vi.mocked(embeddingClient.generateEmbedding).mockResolvedValue(
      Array.from({ length: 1536 }, () => 0.1),
    );
    vi.mocked(embeddingsRepository.upsertEmbeddingForEntryIfEntryUpdatedAtMatches).mockResolvedValue(
      true,
    );

    const waitUntilSpy = vi.fn();
    const requestContextSymbol = Symbol.for("@next/request-context");
    Reflect.set(globalThis, requestContextSymbol, {
      get: () => ({ waitUntil: waitUntilSpy }),
    });

    try {
      triggerEmbeddingRefreshForEntryInBackground(
        {
          workId: baseEntry.workId,
          entryId: baseEntry.id,
        },
        {
          supabaseClient,
          user,
          codexRepository,
          embeddingsRepository,
          embeddingClient,
        },
      );

      expect(waitUntilSpy).toHaveBeenCalledTimes(1);
      await expect(waitUntilSpy.mock.calls[0][0]).resolves.toBeUndefined();
    } finally {
      Reflect.deleteProperty(globalThis, requestContextSymbol);
    }
  });
});
