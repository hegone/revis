import { beforeEach, describe, expect, it, vi } from "vitest";
import { requireAuthWithClient, AuthError } from "@/core/auth/auth-session";
import {
  createCodexEntryAction,
  deleteCodexEntryAction,
  getCodexChangelogAction,
  getCodexEntryAction,
  getRecentCodexChangesAction,
  listPendingSuggestionsAction,
  listCodexEntriesAction,
  refreshCodexEmbeddingsAction,
  resolveSuggestionAction,
  semanticSearchCodexAction,
  searchCodexEntriesAction,
  updateCodexEntryAction,
} from "@/features/codex/actions";
import {
  createCodexEntryForWorkForUser,
  deleteCodexEntryForWorkForUser,
  getCodexChangelogForEntryForWorkForUser,
  getCodexEntryForWorkForUser,
  getRecentCodexChangesForWorkForUser,
  listCodexEntriesForWorkForUser,
  searchCodexEntriesForWorkForUser,
  updateCodexEntryForWorkForUser,
} from "@/features/codex/services/codex-service";
import {
  refreshCodexEmbeddingsForWorkForUser as refreshCodexEmbeddingsForWorkForUserFromSearchService,
  semanticSearchCodexForWorkForUser as semanticSearchCodexForWorkForUserFromSearchService,
} from "@/features/codex/services/codex-search-service";
import {
  listPendingSuggestionsForWorkForUser,
  resolveSuggestionForWorkForUser,
} from "@/features/codex/services/codex-suggestion-service";

vi.mock("@/core/auth/auth-session", () => ({
  requireAuthWithClient: vi.fn(),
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

vi.mock("@/features/codex/services/codex-service", () => ({
  createCodexEntryForWorkForUser: vi.fn(),
  listCodexEntriesForWorkForUser: vi.fn(),
  getCodexEntryForWorkForUser: vi.fn(),
  updateCodexEntryForWorkForUser: vi.fn(),
  deleteCodexEntryForWorkForUser: vi.fn(),
  searchCodexEntriesForWorkForUser: vi.fn(),
  getCodexChangelogForEntryForWorkForUser: vi.fn(),
  getRecentCodexChangesForWorkForUser: vi.fn(),
}));

vi.mock("@/features/codex/services/codex-search-service", () => ({
  semanticSearchCodexForWorkForUser: vi.fn(),
  refreshCodexEmbeddingsForWorkForUser: vi.fn(),
}));

vi.mock("@/features/codex/services/codex-suggestion-service", () => ({
  listPendingSuggestionsForWorkForUser: vi.fn(),
  resolveSuggestionForWorkForUser: vi.fn(),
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

describe("codex actions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireAuthWithClient).mockResolvedValue({
      supabaseClient: {} as never,
      user: {
        id: "3f8608dc-17ce-4219-974f-d5cb74e6f55e",
        email: "test@example.com",
      },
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
      { action: listPendingSuggestionsAction, invalidInput: { workId: "invalid-uuid" } },
      {
        action: resolveSuggestionAction,
        invalidInput: {
          workId: WORK_ID,
          suggestionId: ENTRY_ID,
          resolution: "modified",
          modifiedPayload: "invalid",
        },
      },
      {
        action: resolveSuggestionAction,
        invalidInput: {
          workId: WORK_ID,
          suggestionId: ENTRY_ID,
          resolution: "modified",
        },
      },
      {
        action: resolveSuggestionAction,
        invalidInput: {
          workId: WORK_ID,
          suggestionId: ENTRY_ID,
          resolution: "approved",
          modifiedPayload: { name: "불필요한 페이로드" },
        },
      },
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
    vi.mocked(requireAuthWithClient).mockRejectedValue(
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
      { action: listPendingSuggestionsAction, validInput: { workId: WORK_ID } },
      {
        action: resolveSuggestionAction,
        validInput: {
          workId: WORK_ID,
          suggestionId: ENTRY_ID,
          resolution: "approved",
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
    vi.mocked(listPendingSuggestionsForWorkForUser).mockResolvedValue({
      success: true,
      data: { suggestions: [{ id: "suggestion-1" }] },
    } as never);
    vi.mocked(resolveSuggestionForWorkForUser).mockResolvedValue({
      success: true,
      data: { suggestion: { id: "suggestion-1" } },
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
    await listPendingSuggestionsAction({ workId: WORK_ID });
    await resolveSuggestionAction({ workId: WORK_ID, suggestionId: ENTRY_ID, resolution: "approved" });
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
    expect(listPendingSuggestionsForWorkForUser).toHaveBeenCalledOnce();
    expect(resolveSuggestionForWorkForUser).toHaveBeenCalledOnce();
    expect(semanticSearchCodexForWorkForUserFromSearchService).toHaveBeenCalledOnce();
    expect(refreshCodexEmbeddingsForWorkForUserFromSearchService).toHaveBeenCalledOnce();
  });
});
