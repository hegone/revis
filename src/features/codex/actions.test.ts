import { beforeEach, describe, expect, it, vi } from "vitest";
import { requireAuth, AuthError } from "@/core/auth/auth-session";
import { createServerSupabaseClient } from "@/core/db/supabase/server";
import {
  createCharacterRelationAction,
  createCodexEntryAction,
  deleteCharacterRelationAction,
  deleteCodexEntryAction,
  getCodexChangelogAction,
  getCodexEntryAction,
  getRecentCodexChangesAction,
  listCharacterRelationsAction,
  listCodexEntriesAction,
  refreshCodexEmbeddingsAction,
  semanticSearchCodexAction,
  searchCodexEntriesAction,
  updateCharacterRelationAction,
  updateCodexEntryAction,
} from "@/features/codex/actions";
import {
  createCharacterRelationForWorkForUser,
  createCodexEntryForWorkForUser,
  deleteCharacterRelationForWorkForUser,
  deleteCodexEntryForWorkForUser,
  getCodexChangelogForEntryForWorkForUser,
  getCodexEntryForWorkForUser,
  getRecentCodexChangesForWorkForUser,
  listCharacterRelationsForWorkForUser,
  listCodexEntriesForWorkForUser,
  searchCodexEntriesForWorkForUser,
  updateCharacterRelationForWorkForUser,
  updateCodexEntryForWorkForUser,
} from "@/features/codex/services/codex-service";
import {
  refreshCodexEmbeddingsForWorkForUser as refreshCodexEmbeddingsForWorkForUserFromSearchService,
  semanticSearchCodexForWorkForUser as semanticSearchCodexForWorkForUserFromSearchService,
} from "@/features/codex/services/codex-search-service";

vi.mock("@/core/auth/auth-session", () => ({
  requireAuth: vi.fn(),
  AuthError: class extends Error {
    code: "UNAUTHORIZED";
    status: number;

    constructor(code: "UNAUTHORIZED", status: number, message: string) {
      super(message);
      this.code = code;
      this.status = status;
    }
  },
}));

vi.mock("@/core/db/supabase/server", () => ({
  createServerSupabaseClient: vi.fn(),
}));

vi.mock("@/features/codex/services/codex-service", () => ({
  createCodexEntryForWorkForUser: vi.fn(),
  listCodexEntriesForWorkForUser: vi.fn(),
  getCodexEntryForWorkForUser: vi.fn(),
  updateCodexEntryForWorkForUser: vi.fn(),
  deleteCodexEntryForWorkForUser: vi.fn(),
  searchCodexEntriesForWorkForUser: vi.fn(),
  getCodexChangelogForEntryForWorkForUser: vi.fn(),
  getRecentCodexChangesForWorkForUser: vi.fn(),
  listCharacterRelationsForWorkForUser: vi.fn(),
  createCharacterRelationForWorkForUser: vi.fn(),
  updateCharacterRelationForWorkForUser: vi.fn(),
  deleteCharacterRelationForWorkForUser: vi.fn(),
}));

vi.mock("@/features/codex/services/codex-search-service", () => ({
  semanticSearchCodexForWorkForUser: vi.fn(),
  refreshCodexEmbeddingsForWorkForUser: vi.fn(),
}));

vi.mock("@/core/utils/logger", () => ({
  logger: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

const WORK_ID = "ea44b0e5-7a3a-4e54-8ca3-8b5d6c6d7d65";
const ENTRY_ID = "8d7d7c52-ae97-4c73-9d3a-7759ed600b31";
const ENTRY_ID_B = "8eaaf090-f0e8-4538-9f0f-7bb95d6f5588";
const RELATION_ID = "5c5b4cbb-bd15-4e09-9f12-c9c68b758b9d";

describe("codex actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createServerSupabaseClient).mockResolvedValue({} as never);
    vi.mocked(requireAuth).mockResolvedValue({
      id: "3f8608dc-17ce-4219-974f-d5cb74e6f55e",
      email: "test@example.com",
    });
  });

  it("returns VALIDATION_ERROR for each action with invalid input", async () => {
    const validationCases: Array<{
      action: (input: unknown) => Promise<{ success: boolean; error?: { code: string } }>;
      invalidInput: unknown;
    }> = [
      { action: createCodexEntryAction, invalidInput: { workId: WORK_ID, category: "character", name: "" } },
      { action: listCodexEntriesAction, invalidInput: { workId: "invalid-uuid" } },
      { action: getCodexEntryAction, invalidInput: { workId: WORK_ID, entryId: "invalid-uuid" } },
      { action: updateCodexEntryAction, invalidInput: { workId: WORK_ID, entryId: ENTRY_ID } },
      { action: deleteCodexEntryAction, invalidInput: { workId: WORK_ID, entryId: "invalid-uuid" } },
      { action: searchCodexEntriesAction, invalidInput: { workId: WORK_ID, query: "   " } },
      { action: getCodexChangelogAction, invalidInput: { workId: WORK_ID, entryId: "invalid-uuid" } },
      { action: getRecentCodexChangesAction, invalidInput: { workId: WORK_ID, limit: 0 } },
      { action: listCharacterRelationsAction, invalidInput: { workId: WORK_ID, characterId: "invalid-uuid" } },
      { action: createCharacterRelationAction, invalidInput: { workId: WORK_ID, characterAId: ENTRY_ID, relationType: "친구" } },
      { action: updateCharacterRelationAction, invalidInput: { workId: WORK_ID, relationId: RELATION_ID } },
      { action: deleteCharacterRelationAction, invalidInput: { workId: WORK_ID, relationId: "invalid-uuid" } },
      { action: semanticSearchCodexAction, invalidInput: { workId: WORK_ID, query: "   " } },
      { action: refreshCodexEmbeddingsAction, invalidInput: { workId: "invalid-uuid" } },
    ];

    for (const validationCase of validationCases) {
      const result = await validationCase.action(validationCase.invalidInput);
      expect(result).toMatchObject({
        success: false,
        error: { code: "VALIDATION_ERROR" },
      });
    }
  });

  it("returns UNAUTHORIZED for each action when auth is missing", async () => {
    vi.mocked(requireAuth).mockRejectedValue(
      new AuthError("UNAUTHORIZED", 401, "인증이 필요합니다"),
    );

    const authCases: Array<{
      action: (input: unknown) => Promise<{ success: boolean; error?: { code: string } }>;
      validInput: unknown;
    }> = [
      { action: createCodexEntryAction, validInput: { workId: WORK_ID, category: "character", name: "주인공" } },
      { action: listCodexEntriesAction, validInput: { workId: WORK_ID } },
      { action: getCodexEntryAction, validInput: { workId: WORK_ID, entryId: ENTRY_ID } },
      { action: updateCodexEntryAction, validInput: { workId: WORK_ID, entryId: ENTRY_ID, name: "수정" } },
      { action: deleteCodexEntryAction, validInput: { workId: WORK_ID, entryId: ENTRY_ID } },
      { action: searchCodexEntriesAction, validInput: { workId: WORK_ID, query: "주인" } },
      { action: getCodexChangelogAction, validInput: { workId: WORK_ID, entryId: ENTRY_ID } },
      { action: getRecentCodexChangesAction, validInput: { workId: WORK_ID, limit: 10 } },
      { action: listCharacterRelationsAction, validInput: { workId: WORK_ID } },
      {
        action: createCharacterRelationAction,
        validInput: {
          workId: WORK_ID,
          characterAId: ENTRY_ID,
          characterBId: ENTRY_ID_B,
          relationType: "동료",
        },
      },
      {
        action: updateCharacterRelationAction,
        validInput: {
          workId: WORK_ID,
          relationId: RELATION_ID,
          relationType: "적",
        },
      },
      {
        action: deleteCharacterRelationAction,
        validInput: {
          workId: WORK_ID,
          relationId: RELATION_ID,
        },
      },
      {
        action: semanticSearchCodexAction,
        validInput: {
          workId: WORK_ID,
          query: "주인공",
        },
      },
      {
        action: refreshCodexEmbeddingsAction,
        validInput: {
          workId: WORK_ID,
        },
      },
    ];

    for (const authCase of authCases) {
      const result = await authCase.action(authCase.validInput);
      expect(result).toEqual({
        success: false,
        error: {
          code: "UNAUTHORIZED",
          message: "인증이 필요합니다",
        },
      });
    }
  });

  it("delegates all valid actions to service functions", async () => {
    vi.mocked(createCodexEntryForWorkForUser).mockResolvedValue({
      success: true,
      data: {
        entry: { id: ENTRY_ID },
      },
    } as never);
    vi.mocked(listCodexEntriesForWorkForUser).mockResolvedValue({
      success: true,
      data: { entries: [{ id: ENTRY_ID }] },
    } as never);
    vi.mocked(getCodexEntryForWorkForUser).mockResolvedValue({
      success: true,
      data: { entry: { id: ENTRY_ID } },
    } as never);
    vi.mocked(updateCodexEntryForWorkForUser).mockResolvedValue({
      success: true,
      data: { entry: { id: ENTRY_ID } },
    } as never);
    vi.mocked(deleteCodexEntryForWorkForUser).mockResolvedValue({
      success: true,
      data: { deleted: true },
    } as never);
    vi.mocked(searchCodexEntriesForWorkForUser).mockResolvedValue({
      success: true,
      data: { entries: [{ id: ENTRY_ID }] },
    } as never);
    vi.mocked(getCodexChangelogForEntryForWorkForUser).mockResolvedValue({
      success: true,
      data: { changelog: [{ id: "log-1" }] },
    } as never);
    vi.mocked(getRecentCodexChangesForWorkForUser).mockResolvedValue({
      success: true,
      data: { changelog: [{ id: "log-2" }] },
    } as never);
    vi.mocked(listCharacterRelationsForWorkForUser).mockResolvedValue({
      success: true,
      data: { relations: [{ id: RELATION_ID }] },
    } as never);
    vi.mocked(createCharacterRelationForWorkForUser).mockResolvedValue({
      success: true,
      data: { relation: { id: RELATION_ID } },
    } as never);
    vi.mocked(updateCharacterRelationForWorkForUser).mockResolvedValue({
      success: true,
      data: { relation: { id: RELATION_ID } },
    } as never);
    vi.mocked(deleteCharacterRelationForWorkForUser).mockResolvedValue({
      success: true,
      data: { deleted: true },
    } as never);
    vi.mocked(semanticSearchCodexForWorkForUserFromSearchService).mockResolvedValue({
      success: true,
      data: {
        entries: [{ id: ENTRY_ID }],
      },
    } as never);
    vi.mocked(refreshCodexEmbeddingsForWorkForUserFromSearchService).mockResolvedValue({
      success: true,
      data: {
        refreshedCount: 1,
      },
    } as never);

    await createCodexEntryAction({ workId: WORK_ID, category: "character", name: "주인공" });
    await listCodexEntriesAction({ workId: WORK_ID });
    await getCodexEntryAction({ workId: WORK_ID, entryId: ENTRY_ID });
    await updateCodexEntryAction({ workId: WORK_ID, entryId: ENTRY_ID, name: "수정" });
    await deleteCodexEntryAction({ workId: WORK_ID, entryId: ENTRY_ID });
    await searchCodexEntriesAction({ workId: WORK_ID, query: "주인" });
    await getCodexChangelogAction({ workId: WORK_ID, entryId: ENTRY_ID });
    await getRecentCodexChangesAction({ workId: WORK_ID, limit: 10 });
    await listCharacterRelationsAction({ workId: WORK_ID });
    await createCharacterRelationAction({
      workId: WORK_ID,
      characterAId: ENTRY_ID,
      characterBId: ENTRY_ID_B,
      relationType: "동료",
    });
    await updateCharacterRelationAction({
      workId: WORK_ID,
      relationId: RELATION_ID,
      relationType: "적",
    });
    await deleteCharacterRelationAction({ workId: WORK_ID, relationId: RELATION_ID });
    await semanticSearchCodexAction({ workId: WORK_ID, query: "주인" });
    await refreshCodexEmbeddingsAction({ workId: WORK_ID });

    expect(createCodexEntryForWorkForUser).toHaveBeenCalledOnce();
    expect(listCodexEntriesForWorkForUser).toHaveBeenCalledOnce();
    expect(getCodexEntryForWorkForUser).toHaveBeenCalledOnce();
    expect(updateCodexEntryForWorkForUser).toHaveBeenCalledOnce();
    expect(deleteCodexEntryForWorkForUser).toHaveBeenCalledOnce();
    expect(searchCodexEntriesForWorkForUser).toHaveBeenCalledOnce();
    expect(getCodexChangelogForEntryForWorkForUser).toHaveBeenCalledOnce();
    expect(getRecentCodexChangesForWorkForUser).toHaveBeenCalledOnce();
    expect(listCharacterRelationsForWorkForUser).toHaveBeenCalledOnce();
    expect(createCharacterRelationForWorkForUser).toHaveBeenCalledOnce();
    expect(updateCharacterRelationForWorkForUser).toHaveBeenCalledOnce();
    expect(deleteCharacterRelationForWorkForUser).toHaveBeenCalledOnce();
    expect(semanticSearchCodexForWorkForUserFromSearchService).toHaveBeenCalledOnce();
    expect(refreshCodexEmbeddingsForWorkForUserFromSearchService).toHaveBeenCalledOnce();
  });
});
