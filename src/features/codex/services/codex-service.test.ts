import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CodexEntry } from "@/core/types/codex";
import { RepositoryError } from "@/core/db/repository-error";
import {
  createCodexEntryForWorkForUser,
  createCharacterRelationForWorkForUser,
  deleteCodexEntryForWorkForUser,
  getCodexEntryForWorkForUser,
  getCodexChangelogForEntryForWorkForUser,
  getRecentCodexChangesForWorkForUser,
  listCodexEntriesForWorkForUser,
  listCharacterRelationsForWorkForUser,
  deleteCharacterRelationForWorkForUser,
  updateCharacterRelationForWorkForUser,
  searchCodexEntriesForWorkForUser,
  updateCodexEntryForWorkForUser,
} from "@/features/codex/services/codex-service";

describe("codex service", () => {
  const user = { id: "3f8608dc-17ce-4219-974f-d5cb74e6f55e", email: "test@example.com" };
  const supabaseClient = {} as never;

  const baseEntry: CodexEntry = {
    id: "8d7d7c52-ae97-4c73-9d3a-7759ed600b31",
    workId: "ea44b0e5-7a3a-4e54-8ca3-8b5d6c6d7d65",
    category: "character",
    name: "주인공",
    description: null,
    attributes: {},
    speechSamples: [],
    status: "confirmed",
    firstEpisode: null,
    lastEpisode: null,
    createdAt: "2026-03-01T00:00:00.000Z",
    updatedAt: "2026-03-01T00:00:00.000Z",
  };

  const usersRepository = {
    getUserPlanById: vi.fn(),
  };

  const codexRepository = {
    countCodexEntriesForWork: vi.fn(),
    listCodexEntriesForWork: vi.fn(),
    getCodexEntryByIdForWork: vi.fn(),
    createCodexEntryForWork: vi.fn(),
    updateCodexEntryForWork: vi.fn(),
    deleteCodexEntryForWork: vi.fn(),
    searchCodexEntriesByKeyword: vi.fn(),
  };

  const changelogRepository = {
    createChangelogEntry: vi.fn(),
    listChangelogForEntry: vi.fn(),
    listRecentChangelogForWork: vi.fn(),
  };

  const embeddingsRepository = {
    upsertEmbeddingForEntry: vi.fn(),
    upsertEmbeddingForEntryIfEntryUpdatedAtMatches: vi.fn(),
  };

  const embeddingClient = {
    generateEmbedding: vi.fn(),
  };

  const relationsRepository = {
    getRelationByIdForWork: vi.fn(),
    createRelationForWork: vi.fn(),
    updateRelationForWork: vi.fn(),
    listRelationsForWork: vi.fn(),
    listRelationsForCharacter: vi.fn(),
    deleteRelationForWork: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns PLAN_LIMIT_EXCEEDED when free plan already has 50 codex entries", async () => {
    vi.mocked(usersRepository.getUserPlanById).mockResolvedValue("free");
    vi.mocked(codexRepository.countCodexEntriesForWork).mockResolvedValue(50);

    const result = await createCodexEntryForWorkForUser(
      {
        workId: baseEntry.workId,
        category: "character",
        name: "새 설정",
      },
      {
        supabaseClient,
        user,
        usersRepository,
        codexRepository,
        changelogRepository,
      },
    );

    expect(result).toEqual({
      success: false,
      error: expect.objectContaining({
        code: "PLAN_LIMIT_EXCEEDED",
      }),
    });
  });

  it("returns PLAN_LIMIT_EXCEEDED when DB trigger rejects concurrent free-plan insert", async () => {
    vi.mocked(usersRepository.getUserPlanById).mockResolvedValue("free");
    vi.mocked(codexRepository.countCodexEntriesForWork).mockResolvedValue(0);
    vi.mocked(codexRepository.createCodexEntryForWork).mockRejectedValue(
      new RepositoryError(
        "CODEX_CREATE_FAILED",
        "설정을 생성하지 못했습니다.",
        "P0001",
        { hint: "PLAN_LIMIT_EXCEEDED", details: "current=50 limit=50" },
      ),
    );

    const result = await createCodexEntryForWorkForUser(
      {
        workId: baseEntry.workId,
        category: "character",
        name: "새 설정",
      },
      {
        supabaseClient,
        user,
        usersRepository,
        codexRepository,
        changelogRepository,
      },
    );

    expect(result).toEqual({
      success: false,
      error: expect.objectContaining({
        code: "PLAN_LIMIT_EXCEEDED",
      }),
    });
  });

  it.each(["23503", "42501"])(
    "returns NOT_FOUND when create fails with db code %s",
    async (dbCode) => {
      vi.mocked(usersRepository.getUserPlanById).mockResolvedValue("master");
      vi.mocked(codexRepository.createCodexEntryForWork).mockRejectedValue(
        new RepositoryError("CODEX_CREATE_FAILED", "설정을 생성하지 못했습니다.", dbCode),
      );

      const result = await createCodexEntryForWorkForUser(
        {
          workId: baseEntry.workId,
          category: "character",
          name: "새 설정",
        },
        {
          supabaseClient,
          user,
          usersRepository,
          codexRepository,
          changelogRepository,
        },
      );

      expect(result).toEqual({
        success: false,
        error: {
          code: "NOT_FOUND",
          message: "작품을 찾을 수 없습니다.",
        },
      });
    },
  );

  it("lists codex entries for work", async () => {
    vi.mocked(codexRepository.listCodexEntriesForWork).mockResolvedValue([baseEntry]);

    const result = await listCodexEntriesForWorkForUser(
      { workId: baseEntry.workId },
      { supabaseClient, user, codexRepository },
    );

    expect(result).toEqual({
      success: true,
      data: { entries: [baseEntry] },
    });
  });

  it("returns NOT_FOUND when getting a missing codex entry", async () => {
    vi.mocked(codexRepository.getCodexEntryByIdForWork).mockResolvedValue(null);

    const result = await getCodexEntryForWorkForUser(
      { workId: baseEntry.workId, entryId: baseEntry.id },
      { supabaseClient, user, codexRepository },
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "설정을 찾을 수 없습니다.",
      },
    });
  });

  it("searches codex entries via repository", async () => {
    vi.mocked(codexRepository.searchCodexEntriesByKeyword).mockResolvedValue([baseEntry]);

    const result = await searchCodexEntriesForWorkForUser(
      { workId: baseEntry.workId, query: "주인" },
      { supabaseClient, user, codexRepository },
    );

    expect(result).toEqual({
      success: true,
      data: { entries: [baseEntry] },
    });
  });

  it("gets changelog for a codex entry", async () => {
    vi.mocked(codexRepository.getCodexEntryByIdForWork).mockResolvedValue(baseEntry);
    vi.mocked(changelogRepository.listChangelogForEntry).mockResolvedValue([
      { id: "log-1" },
    ] as never);

    const result = await getCodexChangelogForEntryForWorkForUser(
      { workId: baseEntry.workId, entryId: baseEntry.id },
      { supabaseClient, user, codexRepository, changelogRepository },
    );

    expect(result).toEqual({
      success: true,
      data: { changelog: [{ id: "log-1" }] },
    });
  });

  it("gets recent codex changes for a work", async () => {
    vi.mocked(changelogRepository.listRecentChangelogForWork).mockResolvedValue([
      { id: "log-2" },
    ] as never);

    const result = await getRecentCodexChangesForWorkForUser(
      { workId: baseEntry.workId, limit: 10 },
      { supabaseClient, user, changelogRepository },
    );

    expect(result).toEqual({
      success: true,
      data: { changelog: [{ id: "log-2" }] },
    });
  });

  it("records a single changelog entry on create", async () => {
    vi.mocked(usersRepository.getUserPlanById).mockResolvedValue("free");
    vi.mocked(codexRepository.countCodexEntriesForWork).mockResolvedValue(0);
    vi.mocked(codexRepository.createCodexEntryForWork).mockResolvedValue(baseEntry);
    vi.mocked(changelogRepository.createChangelogEntry).mockResolvedValue({
      id: "fdaeb6dc-9f02-4b05-bef3-8d3cb5d98506",
    } as never);

    const result = await createCodexEntryForWorkForUser(
      {
        workId: baseEntry.workId,
        category: "character",
        name: "주인공",
      },
      {
        supabaseClient,
        user,
        usersRepository,
        codexRepository,
        changelogRepository,
      },
    );

    expect(result.success).toBe(true);
    expect(changelogRepository.createChangelogEntry).toHaveBeenCalledTimes(1);
    expect(changelogRepository.createChangelogEntry).toHaveBeenCalledWith(
      supabaseClient,
      expect.objectContaining({
        codexEntryId: baseEntry.id,
        changeType: "created",
      }),
    );
  });

  it("returns success even when changelog recording fails on create", async () => {
    vi.mocked(usersRepository.getUserPlanById).mockResolvedValue("free");
    vi.mocked(codexRepository.countCodexEntriesForWork).mockResolvedValue(0);
    vi.mocked(codexRepository.createCodexEntryForWork).mockResolvedValue(baseEntry);
    vi.mocked(changelogRepository.createChangelogEntry).mockRejectedValue(
      new Error("changelog insert failed"),
    );

    const result = await createCodexEntryForWorkForUser(
      {
        workId: baseEntry.workId,
        category: "character",
        name: "주인공",
      },
      {
        supabaseClient,
        user,
        usersRepository,
        codexRepository,
        changelogRepository,
      },
    );

    expect(result).toEqual({
      success: true,
      data: { entry: baseEntry },
    });
  });

  it("triggers embedding refresh in background after create", async () => {
    vi.mocked(usersRepository.getUserPlanById).mockResolvedValue("master");
    vi.mocked(codexRepository.createCodexEntryForWork).mockResolvedValue(baseEntry);
    vi.mocked(codexRepository.getCodexEntryByIdForWork).mockResolvedValue(baseEntry);
    vi.mocked(changelogRepository.createChangelogEntry).mockResolvedValue({
      id: "log-embedding-create",
    } as never);
    vi.mocked(embeddingClient.generateEmbedding).mockResolvedValue(
      Array.from({ length: 1536 }, () => 0.1),
    );
    vi.mocked(embeddingsRepository.upsertEmbeddingForEntryIfEntryUpdatedAtMatches).mockResolvedValue(
      true,
    );

    const result = await createCodexEntryForWorkForUser(
      {
        workId: baseEntry.workId,
        category: "character",
        name: "주인공",
      },
      {
        supabaseClient,
        user,
        usersRepository,
        codexRepository,
        changelogRepository,
        embeddingsRepository,
        embeddingClient,
      },
    );

    expect(result.success).toBe(true);
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
    expect(embeddingClient.generateEmbedding).toHaveBeenCalledTimes(1);
    expect(embeddingsRepository.upsertEmbeddingForEntryIfEntryUpdatedAtMatches).toHaveBeenCalledTimes(
      1,
    );
  });

  it("records one changelog entry per changed field on update", async () => {
    vi.mocked(codexRepository.getCodexEntryByIdForWork).mockResolvedValue(baseEntry);
    vi.mocked(codexRepository.updateCodexEntryForWork).mockResolvedValue({
      ...baseEntry,
      name: "변경된 이름",
      attributes: { appearance: "빨간 머리" },
    });
    vi.mocked(changelogRepository.createChangelogEntry).mockResolvedValue({
      id: "fdaeb6dc-9f02-4b05-bef3-8d3cb5d98506",
    } as never);

    const result = await updateCodexEntryForWorkForUser(
      {
        workId: baseEntry.workId,
        entryId: baseEntry.id,
        name: "변경된 이름",
        attributes: { appearance: "빨간 머리" },
      },
      {
        supabaseClient,
        user,
        codexRepository,
        changelogRepository,
      },
    );

    expect(result.success).toBe(true);
    expect(changelogRepository.createChangelogEntry).toHaveBeenCalledTimes(2);
    expect(changelogRepository.createChangelogEntry).toHaveBeenNthCalledWith(
      1,
      supabaseClient,
      expect.objectContaining({ fieldName: "name", changeType: "updated" }),
    );
    expect(changelogRepository.createChangelogEntry).toHaveBeenNthCalledWith(
      2,
      supabaseClient,
      expect.objectContaining({ fieldName: "attributes", changeType: "updated" }),
    );
  });

  it("does not record attributes changelog when only JSON key order differs", async () => {
    const current = {
      ...baseEntry,
      attributes: { appearance: "빨간 머리", personality: "차분함" },
    };
    vi.mocked(codexRepository.getCodexEntryByIdForWork).mockResolvedValue(current);
    vi.mocked(codexRepository.updateCodexEntryForWork).mockResolvedValue({
      ...current,
      attributes: { personality: "차분함", appearance: "빨간 머리" },
    });

    const result = await updateCodexEntryForWorkForUser(
      {
        workId: baseEntry.workId,
        entryId: baseEntry.id,
        attributes: { personality: "차분함", appearance: "빨간 머리" },
      },
      {
        supabaseClient,
        user,
        codexRepository,
        changelogRepository,
      },
    );

    expect(result.success).toBe(true);
    expect(changelogRepository.createChangelogEntry).not.toHaveBeenCalled();
  });

  it("does not trigger embedding refresh when codex update is a no-op", async () => {
    vi.mocked(codexRepository.getCodexEntryByIdForWork).mockResolvedValue(baseEntry);
    vi.mocked(codexRepository.updateCodexEntryForWork).mockResolvedValue(baseEntry);
    vi.mocked(embeddingClient.generateEmbedding).mockResolvedValue(
      Array.from({ length: 1536 }, () => 0.1),
    );

    const result = await updateCodexEntryForWorkForUser(
      {
        workId: baseEntry.workId,
        entryId: baseEntry.id,
        name: baseEntry.name,
      },
      {
        supabaseClient,
        user,
        codexRepository,
        changelogRepository,
        embeddingsRepository,
        embeddingClient,
      },
    );

    expect(result).toEqual({
      success: true,
      data: {
        entry: baseEntry,
      },
    });
    await Promise.resolve();
    expect(changelogRepository.createChangelogEntry).not.toHaveBeenCalled();
    expect(codexRepository.updateCodexEntryForWork).not.toHaveBeenCalled();
    expect(embeddingClient.generateEmbedding).not.toHaveBeenCalled();
    expect(
      embeddingsRepository.upsertEmbeddingForEntryIfEntryUpdatedAtMatches,
    ).not.toHaveBeenCalled();
  });

  it("uses snake_case changelog field names for updated columns", async () => {
    vi.mocked(codexRepository.getCodexEntryByIdForWork).mockResolvedValue(baseEntry);
    vi.mocked(codexRepository.updateCodexEntryForWork).mockResolvedValue({
      ...baseEntry,
      speechSamples: ["새 말버릇"],
      firstEpisode: 2,
    });
    vi.mocked(changelogRepository.createChangelogEntry).mockResolvedValue({
      id: "fdaeb6dc-9f02-4b05-bef3-8d3cb5d98506",
    } as never);

    const result = await updateCodexEntryForWorkForUser(
      {
        workId: baseEntry.workId,
        entryId: baseEntry.id,
        speechSamples: ["새 말버릇"],
        firstEpisode: 2,
      },
      {
        supabaseClient,
        user,
        codexRepository,
        changelogRepository,
      },
    );

    expect(result.success).toBe(true);
    expect(changelogRepository.createChangelogEntry).toHaveBeenCalledWith(
      supabaseClient,
      expect.objectContaining({
        fieldName: "speech_samples",
        changeType: "updated",
      }),
    );
    expect(changelogRepository.createChangelogEntry).toHaveBeenCalledWith(
      supabaseClient,
      expect.objectContaining({
        fieldName: "first_episode",
        changeType: "updated",
      }),
    );
  });

  it("returns VALIDATION_ERROR when updating attributes with invalid schema", async () => {
    vi.mocked(codexRepository.getCodexEntryByIdForWork).mockResolvedValue(baseEntry);

    const result = await updateCodexEntryForWorkForUser(
      {
        workId: baseEntry.workId,
        entryId: baseEntry.id,
        attributes: { appearance: 123 },
      } as never,
      {
        supabaseClient,
        user,
        codexRepository,
        changelogRepository,
      },
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: expect.any(String),
      },
    });
    expect(codexRepository.updateCodexEntryForWork).not.toHaveBeenCalled();
  });

  it("returns NOT_FOUND when updating a missing entry", async () => {
    vi.mocked(codexRepository.getCodexEntryByIdForWork).mockResolvedValue(null);

    const result = await updateCodexEntryForWorkForUser(
      {
        workId: baseEntry.workId,
        entryId: baseEntry.id,
        name: "변경된 이름",
      },
      {
        supabaseClient,
        user,
        codexRepository,
        changelogRepository,
      },
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "설정을 찾을 수 없습니다.",
      },
    });
  });

  it("rejects partial codex update that creates an inverted episode range", async () => {
    vi.mocked(codexRepository.getCodexEntryByIdForWork).mockResolvedValue({
      ...baseEntry,
      firstEpisode: 20,
      lastEpisode: 30,
    });

    const result = await updateCodexEntryForWorkForUser(
      {
        workId: baseEntry.workId,
        entryId: baseEntry.id,
        lastEpisode: 5,
      },
      {
        supabaseClient,
        user,
        codexRepository,
        changelogRepository,
      },
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "첫 등장 회차는 마지막 등장 회차보다 클 수 없습니다.",
      },
    });
    expect(codexRepository.updateCodexEntryForWork).not.toHaveBeenCalled();
  });

  it("allows clearing codex episode bounds with null on update", async () => {
    vi.mocked(codexRepository.getCodexEntryByIdForWork).mockResolvedValue({
      ...baseEntry,
      firstEpisode: 20,
      lastEpisode: 30,
    });
    vi.mocked(codexRepository.updateCodexEntryForWork).mockResolvedValue({
      ...baseEntry,
      firstEpisode: 20,
      lastEpisode: null,
    });

    const result = await updateCodexEntryForWorkForUser(
      {
        workId: baseEntry.workId,
        entryId: baseEntry.id,
        lastEpisode: null,
      },
      {
        supabaseClient,
        user,
        codexRepository,
        changelogRepository,
      },
    );

    expect(result.success).toBe(true);
    expect(codexRepository.updateCodexEntryForWork).toHaveBeenCalledWith(
      supabaseClient,
      baseEntry.workId,
      baseEntry.id,
      expect.objectContaining({ lastEpisode: null }),
    );
  });

  it("does not fail codex update when embedding refresh background task errors", async () => {
    vi.mocked(codexRepository.getCodexEntryByIdForWork).mockResolvedValue(baseEntry);
    vi.mocked(codexRepository.updateCodexEntryForWork).mockResolvedValue({
      ...baseEntry,
      description: "새 설명",
    });
    vi.mocked(changelogRepository.createChangelogEntry).mockResolvedValue({
      id: "log-embedding-update",
    } as never);
    vi.mocked(embeddingClient.generateEmbedding).mockRejectedValue(
      new Error("embedding timeout"),
    );

    const result = await updateCodexEntryForWorkForUser(
      {
        workId: baseEntry.workId,
        entryId: baseEntry.id,
        description: "새 설명",
      },
      {
        supabaseClient,
        user,
        codexRepository,
        changelogRepository,
        embeddingsRepository,
        embeddingClient,
      },
    );

    expect(result).toEqual({
      success: true,
      data: {
        entry: {
          ...baseEntry,
          description: "새 설명",
        },
      },
    });
    await Promise.resolve();
    expect(embeddingClient.generateEmbedding).toHaveBeenCalledTimes(1);
  });

  it("does not record a changelog entry when deleting a codex entry (hard delete)", async () => {
    vi.mocked(codexRepository.getCodexEntryByIdForWork).mockResolvedValue(baseEntry);

    const result = await deleteCodexEntryForWorkForUser(
      {
        workId: baseEntry.workId,
        entryId: baseEntry.id,
      },
      {
        supabaseClient,
        user,
        codexRepository,
        changelogRepository,
      },
    );

    expect(result).toEqual({ success: true, data: { deleted: true } });
    expect(changelogRepository.createChangelogEntry).not.toHaveBeenCalled();
    expect(codexRepository.deleteCodexEntryForWork).toHaveBeenCalledTimes(1);
  });

  it("rejects relations that connect the same character", async () => {
    const result = await createCharacterRelationForWorkForUser(
      {
        workId: baseEntry.workId,
        characterAId: baseEntry.id,
        characterBId: baseEntry.id,
        relationType: "친구",
      },
      {
        supabaseClient,
        user,
        codexRepository,
        relationsRepository,
      },
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "관계는 동일한 캐릭터를 연결할 수 없습니다.",
      },
    });
  });

  it("rejects relations that include non-character codex entries", async () => {
    vi.mocked(codexRepository.getCodexEntryByIdForWork)
      .mockResolvedValueOnce({
        ...baseEntry,
        category: "place",
      })
      .mockResolvedValueOnce(baseEntry);

    const result = await createCharacterRelationForWorkForUser(
      {
        workId: baseEntry.workId,
        characterAId: baseEntry.id,
        characterBId: "d5f7255f-5602-4458-a933-f8c36ef9fd31",
        relationType: "동료",
      },
      {
        supabaseClient,
        user,
        codexRepository,
        relationsRepository,
      },
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "관계는 캐릭터 항목끼리만 연결할 수 있습니다.",
      },
    });
  });

  it("returns NOT_FOUND when relation target belongs to another work", async () => {
    vi.mocked(codexRepository.getCodexEntryByIdForWork)
      .mockResolvedValueOnce(baseEntry)
      .mockResolvedValueOnce(null);

    const result = await createCharacterRelationForWorkForUser(
      {
        workId: baseEntry.workId,
        characterAId: baseEntry.id,
        characterBId: "d5f7255f-5602-4458-a933-f8c36ef9fd31",
        relationType: "동료",
      },
      {
        supabaseClient,
        user,
        codexRepository,
        relationsRepository,
      },
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "캐릭터를 찾을 수 없습니다.",
      },
    });
  });

  it("lists character relations for a work", async () => {
    vi.mocked(relationsRepository.listRelationsForWork).mockResolvedValue([
      { id: "rel-1" },
    ] as never);

    const result = await listCharacterRelationsForWorkForUser(
      { workId: baseEntry.workId },
      { supabaseClient, user, relationsRepository },
    );

    expect(result).toEqual({
      success: true,
      data: { relations: [{ id: "rel-1" }] },
    });
  });

  it("deletes a character relation", async () => {
    vi.mocked(relationsRepository.deleteRelationForWork).mockResolvedValue(true);

    const result = await deleteCharacterRelationForWorkForUser(
      { workId: baseEntry.workId, relationId: "5c5b4cbb-bd15-4e09-9f12-c9c68b758b9d" },
      { supabaseClient, user, relationsRepository },
    );

    expect(result).toEqual({ success: true, data: { deleted: true } });
    expect(relationsRepository.deleteRelationForWork).toHaveBeenCalledTimes(1);
  });

  it("returns NOT_FOUND when deleting a missing relation", async () => {
    vi.mocked(relationsRepository.deleteRelationForWork).mockResolvedValue(false as never);

    const result = await deleteCharacterRelationForWorkForUser(
      { workId: baseEntry.workId, relationId: "5c5b4cbb-bd15-4e09-9f12-c9c68b758b9d" },
      { supabaseClient, user, relationsRepository },
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "관계를 찾을 수 없습니다.",
      },
    });
  });

  it("returns NOT_FOUND when updating a missing relation", async () => {
    vi.mocked(relationsRepository.getRelationByIdForWork).mockResolvedValue(null);

    const result = await updateCharacterRelationForWorkForUser(
      {
        workId: baseEntry.workId,
        relationId: "5c5b4cbb-bd15-4e09-9f12-c9c68b758b9d",
        relationType: "적",
      },
      {
        supabaseClient,
        user,
        relationsRepository,
      },
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "관계를 찾을 수 없습니다.",
      },
    });
    expect(relationsRepository.updateRelationForWork).not.toHaveBeenCalled();
  });

  it("rejects partial relation update that creates an inverted episode range", async () => {
    vi.mocked(relationsRepository.getRelationByIdForWork).mockResolvedValue({
      id: "5c5b4cbb-bd15-4e09-9f12-c9c68b758b9d",
      workId: baseEntry.workId,
      characterAId: baseEntry.id,
      characterBId: "8eaaf090-f0e8-4538-9f0f-7bb95d6f5588",
      relationType: "동료",
      description: null,
      startEpisode: 12,
      endEpisode: 18,
      createdAt: "2026-03-01T00:00:00.000Z",
      updatedAt: "2026-03-01T00:00:00.000Z",
    });

    const result = await updateCharacterRelationForWorkForUser(
      {
        workId: baseEntry.workId,
        relationId: "5c5b4cbb-bd15-4e09-9f12-c9c68b758b9d",
        endEpisode: 4,
      },
      {
        supabaseClient,
        user,
        relationsRepository,
      },
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "관계 시작 회차는 종료 회차보다 클 수 없습니다.",
      },
    });
    expect(relationsRepository.updateRelationForWork).not.toHaveBeenCalled();
  });

  it("allows clearing relation episode bounds with null on update", async () => {
    vi.mocked(relationsRepository.getRelationByIdForWork).mockResolvedValue({
      id: "5c5b4cbb-bd15-4e09-9f12-c9c68b758b9d",
      workId: baseEntry.workId,
      characterAId: baseEntry.id,
      characterBId: "8eaaf090-f0e8-4538-9f0f-7bb95d6f5588",
      relationType: "동료",
      description: null,
      startEpisode: 12,
      endEpisode: 18,
      createdAt: "2026-03-01T00:00:00.000Z",
      updatedAt: "2026-03-01T00:00:00.000Z",
    });
    vi.mocked(relationsRepository.updateRelationForWork).mockResolvedValue({
      id: "5c5b4cbb-bd15-4e09-9f12-c9c68b758b9d",
      workId: baseEntry.workId,
      characterAId: baseEntry.id,
      characterBId: "8eaaf090-f0e8-4538-9f0f-7bb95d6f5588",
      relationType: "동료",
      description: null,
      startEpisode: 12,
      endEpisode: null,
      createdAt: "2026-03-01T00:00:00.000Z",
      updatedAt: "2026-03-01T00:00:00.000Z",
    });

    const result = await updateCharacterRelationForWorkForUser(
      {
        workId: baseEntry.workId,
        relationId: "5c5b4cbb-bd15-4e09-9f12-c9c68b758b9d",
        endEpisode: null,
      },
      {
        supabaseClient,
        user,
        relationsRepository,
      },
    );

    expect(result.success).toBe(true);
    expect(relationsRepository.updateRelationForWork).toHaveBeenCalledWith(
      supabaseClient,
      baseEntry.workId,
      "5c5b4cbb-bd15-4e09-9f12-c9c68b758b9d",
      expect.objectContaining({ endEpisode: null }),
    );
  });
});
