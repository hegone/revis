import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  CodexEntry,
  CodexSuggestion,
  ExtractSettingsNewEntrySuggestionPayload,
  ExtractSettingsUpdateEntrySuggestionPayload,
  LinkSuggestionPayload,
} from "@/core/types/codex";
import { resolveSuggestionForWorkForUser } from "./codex-suggestion-service";

const USER = {
  id: "3f8608dc-17ce-4219-974f-d5cb74e6f55e",
  email: "test@example.com",
};

const WORK_ID = "ea44b0e5-7a3a-4e54-8ca3-8b5d6c6d7d65";
const SUGGESTION_ID = "8d7d7c52-ae97-4c73-9d3a-7759ed600b31";
const ENTRY_ID = "9bfa7095-6bb7-4bfd-a9ae-36d94eef9c59";

function createEntry(overrides: Partial<CodexEntry> = {}): CodexEntry {
  return {
    id: ENTRY_ID,
    workId: WORK_ID,
    category: "character",
    name: "김도현",
    description: "검사",
    attributes: {},
    speechSamples: [],
    status: "confirmed",
    firstEpisode: 1,
    lastEpisode: null,
    createdAt: "2026-03-07T00:00:00.000Z",
    updatedAt: "2026-03-07T00:00:00.000Z",
    ...overrides,
  };
}

function createSuggestion(
  overrides: Partial<CodexSuggestion> & Pick<CodexSuggestion, "suggestionType" | "suggestedData">,
): CodexSuggestion {
  const baseSuggestion: CodexSuggestion = {
    id: SUGGESTION_ID,
    workId: WORK_ID,
    jobId: "4ba9fd85-3951-4897-91b0-4b823334b406",
    episodeId: "55ca9bc8-ebf2-4350-8d4b-7b3a0ca8a6d6",
    suggestionType: "new_entry",
    category: "character",
    targetEntryId: ENTRY_ID,
    suggestedData: {},
    reasoning: "근거",
    status: "pending",
    resolvedAt: null,
    createdAt: "2026-03-07T00:00:00.000Z",
  };

  return {
    ...baseSuggestion,
    ...overrides,
  };
}

describe("resolveSuggestionForWorkForUser", () => {
  const suggestionsRepository = {
    getByIdForWork: vi.fn(),
    listPendingForWork: vi.fn(),
    updateStatus: vi.fn(),
    claimResolution: vi.fn(),
    completeResolution: vi.fn(),
    releaseResolution: vi.fn(),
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
  const entryLinksRepository = {
    getByIdForWork: vi.fn(),
    listForWork: vi.fn(),
    listForEntry: vi.fn(),
    createForWork: vi.fn(),
    updateForWork: vi.fn(),
    deleteForWork: vi.fn(),
    listForEntryWithDetails: vi.fn(),
  };
  const createCodexEntry = vi.fn();
  const updateCodexEntry = vi.fn();
  const resolveLinkSuggestion = vi.fn();

  function createContext() {
    return {
      supabaseClient: {} as never,
      user: USER,
      suggestionsRepository,
      usersRepository,
      codexRepository,
      changelogRepository,
      entryLinksRepository,
      createCodexEntryForWorkForUser: createCodexEntry,
      updateCodexEntryForWorkForUser: updateCodexEntry,
      resolveLinkSuggestionForWorkForUser: resolveLinkSuggestion,
      entryLinksWithDetailsRepository: entryLinksRepository,
    };
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("approves a new_entry suggestion through the existing create-entry service and records the created entry id on the suggestion", async () => {
    const payload: ExtractSettingsNewEntrySuggestionPayload = {
      name: "김도현",
      description: "새 인물",
      sourceParagraphs: [{ paragraphIndex: 0, excerpt: "김도현은 검사였다." }],
      attributes: { age: "30대" },
      speechSamples: ["난 간다."],
      firstEpisode: 1,
    };
    const createdEntry = createEntry({ id: "1d0f2bb6-c4ea-4eb4-8b64-592c0d7dfb8f" });
    const suggestion = createSuggestion({
      suggestionType: "new_entry",
      targetEntryId: null,
      suggestedData: payload,
    });

    suggestionsRepository.getByIdForWork.mockResolvedValue(suggestion);
    suggestionsRepository.claimResolution.mockResolvedValue({
      ...suggestion,
      status: "resolving",
    });
    createCodexEntry.mockResolvedValue({ success: true, data: { entry: createdEntry } });
    suggestionsRepository.completeResolution.mockResolvedValue({
      ...suggestion,
      status: "approved",
      targetEntryId: createdEntry.id,
      resolvedAt: "2026-03-07T00:01:00.000Z",
    });

    const result = await resolveSuggestionForWorkForUser(
      {
        workId: WORK_ID,
        suggestionId: suggestion.id,
        resolution: "approved",
      },
      {
        ...createContext(),
      },
    );

    expect(createCodexEntry).toHaveBeenCalledWith(
      {
        workId: WORK_ID,
        category: "character",
        name: "김도현",
        description: "새 인물",
        attributes: { age: "30대" },
        speechSamples: ["난 간다."],
        firstEpisode: 1,
        lastEpisode: undefined,
        confirmedByAuthor: true,
      },
      expect.any(Object),
    );
    expect(updateCodexEntry).not.toHaveBeenCalled();
    expect(suggestionsRepository.claimResolution).toHaveBeenCalledWith(
      expect.anything(),
      WORK_ID,
      suggestion.id,
    );
    expect(suggestionsRepository.completeResolution).toHaveBeenCalledWith(
      expect.anything(),
      WORK_ID,
      suggestion.id,
      "approved",
      { targetEntryId: createdEntry.id },
    );
    expect(result).toEqual({
      success: true,
      data: {
        suggestion: expect.objectContaining({
          id: suggestion.id,
          status: "approved",
          targetEntryId: createdEntry.id,
        }),
        entry: createdEntry,
      },
    });
  });

  it("rejects an update_entry suggestion without codex write side effects", async () => {
    const payload: ExtractSettingsUpdateEntrySuggestionPayload = {
      description: "수정 설명",
      sourceParagraphs: [{ paragraphIndex: 1, excerpt: "김도현은 다시 등장했다." }],
    };
    const suggestion = createSuggestion({
      suggestionType: "update_entry",
      suggestedData: payload,
    });

    suggestionsRepository.getByIdForWork.mockResolvedValue(suggestion);
    suggestionsRepository.claimResolution.mockResolvedValue({
      ...suggestion,
      status: "resolving",
    });
    suggestionsRepository.completeResolution.mockResolvedValue({
      ...suggestion,
      status: "rejected",
      resolvedAt: "2026-03-07T00:02:00.000Z",
    });

    const result = await resolveSuggestionForWorkForUser(
      {
        workId: WORK_ID,
        suggestionId: suggestion.id,
        resolution: "rejected",
      },
      {
        ...createContext(),
      },
    );

    expect(createCodexEntry).not.toHaveBeenCalled();
    expect(updateCodexEntry).not.toHaveBeenCalled();
    expect(suggestionsRepository.completeResolution).toHaveBeenCalledWith(
      expect.anything(),
      WORK_ID,
      suggestion.id,
      "rejected",
    );
    expect(result).toEqual({
      success: true,
      data: {
        suggestion: expect.objectContaining({
          id: suggestion.id,
          status: "rejected",
        }),
      },
    });
  });

  it("releases a claimed suggestion when reject finalization fails before any codex side effect runs", async () => {
    const payload: ExtractSettingsUpdateEntrySuggestionPayload = {
      description: "거절 실패",
      sourceParagraphs: [{ paragraphIndex: 0, excerpt: "제안 거절 중 오류" }],
    };
    const suggestion = createSuggestion({
      suggestionType: "update_entry",
      suggestedData: payload,
    });

    suggestionsRepository.getByIdForWork.mockResolvedValue(suggestion);
    suggestionsRepository.claimResolution.mockResolvedValue({
      ...suggestion,
      status: "resolving",
    });
    suggestionsRepository.completeResolution.mockRejectedValue(new Error("reject finalize failed"));
    suggestionsRepository.releaseResolution.mockResolvedValue({
      ...suggestion,
      status: "pending",
    });

    const result = await resolveSuggestionForWorkForUser(
      {
        workId: WORK_ID,
        suggestionId: suggestion.id,
        resolution: "rejected",
      },
      {
        ...createContext(),
      },
    );

    expect(createCodexEntry).not.toHaveBeenCalled();
    expect(updateCodexEntry).not.toHaveBeenCalled();
    expect(suggestionsRepository.releaseResolution).toHaveBeenCalledWith(
      expect.anything(),
      WORK_ID,
      suggestion.id,
    );
    expect(result).toEqual({
      success: false,
      error: {
        code: "UNEXPECTED_ERROR",
        message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
      },
    });
  });

  it("retries the claim when a failed claim is re-read as pending after another resolver releases it", async () => {
    const payload: ExtractSettingsUpdateEntrySuggestionPayload = {
      description: "경합 중",
      sourceParagraphs: [{ paragraphIndex: 0, excerpt: "다른 처리에서 먼저 잡았다가 놓음" }],
    };
    const suggestion = createSuggestion({
      suggestionType: "update_entry",
      suggestedData: payload,
    });

    suggestionsRepository.getByIdForWork
      .mockResolvedValueOnce(suggestion)
      .mockResolvedValueOnce({
        ...suggestion,
        status: "pending",
      });
    suggestionsRepository.claimResolution
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        ...suggestion,
        status: "resolving",
      });
    suggestionsRepository.completeResolution.mockResolvedValue({
      ...suggestion,
      status: "rejected",
      resolvedAt: "2026-03-07T00:02:00.000Z",
    });

    const result = await resolveSuggestionForWorkForUser(
      {
        workId: WORK_ID,
        suggestionId: suggestion.id,
        resolution: "rejected",
      },
      {
        ...createContext(),
      },
    );

    expect(suggestionsRepository.claimResolution).toHaveBeenCalledTimes(2);
    expect(result).toEqual({
      success: true,
      data: {
        suggestion: expect.objectContaining({
          id: suggestion.id,
          status: "rejected",
        }),
      },
    });
    expect(suggestionsRepository.releaseResolution).not.toHaveBeenCalled();
  });

  it("uses the modified payload for update_entry resolution and marks the suggestion modified only after the update succeeds", async () => {
    const storedPayload: ExtractSettingsUpdateEntrySuggestionPayload = {
      description: "원래 설명",
      sourceParagraphs: [{ paragraphIndex: 0, excerpt: "원래 문단" }],
    };
    const modifiedPayload: ExtractSettingsUpdateEntrySuggestionPayload = {
      description: "작가 수정 설명",
      lastEpisode: 12,
      sourceParagraphs: [{ paragraphIndex: 2, excerpt: "수정된 문단" }],
    };
    const suggestion = createSuggestion({
      suggestionType: "update_entry",
      suggestedData: storedPayload,
    });
    const updatedEntry = createEntry({
      description: modifiedPayload.description ?? null,
      lastEpisode: modifiedPayload.lastEpisode ?? null,
    });

    suggestionsRepository.getByIdForWork.mockResolvedValue(suggestion);
    suggestionsRepository.claimResolution.mockResolvedValue({
      ...suggestion,
      status: "resolving",
    });
    updateCodexEntry.mockResolvedValue({ success: true, data: { entry: updatedEntry } });
    suggestionsRepository.completeResolution.mockResolvedValue({
      ...suggestion,
      status: "modified",
      resolvedAt: "2026-03-07T00:03:00.000Z",
    });

    const result = await resolveSuggestionForWorkForUser(
      {
        workId: WORK_ID,
        suggestionId: suggestion.id,
        resolution: "modified",
        modifiedPayload,
      },
      {
        ...createContext(),
      },
    );

    expect(updateCodexEntry).toHaveBeenCalledWith(
      {
        workId: WORK_ID,
        entryId: ENTRY_ID,
        name: undefined,
        description: "작가 수정 설명",
        attributes: undefined,
        speechSamples: undefined,
        firstEpisode: undefined,
        lastEpisode: 12,
        confirmedByAuthor: true,
      },
      expect.any(Object),
    );
    expect(suggestionsRepository.completeResolution).toHaveBeenCalledWith(
      expect.anything(),
      WORK_ID,
      suggestion.id,
      "modified",
    );
    expect(result).toEqual({
      success: true,
      data: {
        suggestion: expect.objectContaining({ id: suggestion.id, status: "modified" }),
        entry: updatedEntry,
      },
    });
  });

  it("passes through null descriptions so update_entry suggestions can clear the description", async () => {
    const payload: ExtractSettingsUpdateEntrySuggestionPayload = {
      description: null,
      sourceParagraphs: [{ paragraphIndex: 0, excerpt: "설명이 더는 필요 없다." }],
    };
    const suggestion = createSuggestion({
      suggestionType: "update_entry",
      suggestedData: payload,
    });
    const updatedEntry = createEntry({ description: null });

    suggestionsRepository.getByIdForWork.mockResolvedValue(suggestion);
    suggestionsRepository.claimResolution.mockResolvedValue({
      ...suggestion,
      status: "resolving",
    });
    updateCodexEntry.mockResolvedValue({ success: true, data: { entry: updatedEntry } });
    suggestionsRepository.completeResolution.mockResolvedValue({
      ...suggestion,
      status: "approved",
      resolvedAt: "2026-03-07T00:04:00.000Z",
    });

    const result = await resolveSuggestionForWorkForUser(
      {
        workId: WORK_ID,
        suggestionId: suggestion.id,
        resolution: "approved",
      },
      {
        ...createContext(),
      },
    );

    expect(updateCodexEntry).toHaveBeenCalledWith(
      expect.objectContaining({
        entryId: ENTRY_ID,
        description: null,
        confirmedByAuthor: true,
      }),
      expect.any(Object),
    );
    expect(result).toEqual({
      success: true,
      data: {
        suggestion: expect.objectContaining({ id: suggestion.id, status: "approved" }),
        entry: updatedEntry,
      },
    });
  });

  it("dispatches new_relation suggestions to the existing relation resolver", async () => {
    const payload: LinkSuggestionPayload = {
      toEntryId: "bc7ef22f-4b62-4a0d-9dd5-a52c0ca13a33",
      presetKey: "related",
    };
    const suggestion = createSuggestion({
      suggestionType: "new_relation",
      suggestedData: payload,
    });
    suggestionsRepository.getByIdForWork.mockResolvedValue(suggestion);
    resolveLinkSuggestion.mockResolvedValue({
      success: true,
      data: { suggestion },
    });

    const result = await resolveSuggestionForWorkForUser(
      {
        workId: WORK_ID,
        suggestionId: suggestion.id,
        resolution: "approved",
      },
      {
        ...createContext(),
      },
    );

    expect(resolveLinkSuggestion).toHaveBeenCalledWith(
      {
        workId: WORK_ID,
        suggestionId: suggestion.id,
        resolution: "approved",
        modifiedPayload: undefined,
      },
      expect.any(Object),
    );
    expect(result).toEqual({
      success: true,
      data: { suggestion },
    });
  });

  it("returns a validation error when a modified relation payload does not match the link suggestion schema", async () => {
    const suggestion = createSuggestion({
      suggestionType: "new_relation",
      suggestedData: {
        toEntryId: "bc7ef22f-4b62-4a0d-9dd5-a52c0ca13a33",
        presetKey: "related",
      } satisfies LinkSuggestionPayload,
    });
    suggestionsRepository.getByIdForWork.mockResolvedValue(suggestion);

    const result = await resolveSuggestionForWorkForUser(
      {
        workId: WORK_ID,
        suggestionId: suggestion.id,
        resolution: "modified",
        modifiedPayload: { presetKey: "related" },
      },
      {
        ...createContext(),
      },
    );

    expect(resolveLinkSuggestion).not.toHaveBeenCalled();
    expect(result).toEqual({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "제안 데이터 형식이 올바르지 않습니다.",
      },
    });
  });

  it("releases a claimed suggestion back to pending when the codex write fails before completion", async () => {
    const payload: ExtractSettingsUpdateEntrySuggestionPayload = {
      description: "실패 케이스",
      sourceParagraphs: [{ paragraphIndex: 0, excerpt: "저장 실패" }],
    };
    const suggestion = createSuggestion({
      suggestionType: "update_entry",
      suggestedData: payload,
    });

    suggestionsRepository.getByIdForWork.mockResolvedValue(suggestion);
    suggestionsRepository.claimResolution.mockResolvedValue({
      ...suggestion,
      status: "resolving",
    });
    updateCodexEntry.mockResolvedValue({
      success: false,
      error: { code: "NOT_FOUND", message: "설정을 찾을 수 없습니다." },
    });
    suggestionsRepository.releaseResolution.mockResolvedValue({
      ...suggestion,
      status: "pending",
    });

    const result = await resolveSuggestionForWorkForUser(
      {
        workId: WORK_ID,
        suggestionId: suggestion.id,
        resolution: "approved",
      },
      {
        ...createContext(),
      },
    );

    expect(suggestionsRepository.releaseResolution).toHaveBeenCalledWith(
      expect.anything(),
      WORK_ID,
      suggestion.id,
    );
    expect(suggestionsRepository.completeResolution).not.toHaveBeenCalled();
    expect(result).toEqual({
      success: false,
      error: { code: "NOT_FOUND", message: "설정을 찾을 수 없습니다." },
    });
  });

  it("returns an unexpected error when suggestion completion cannot record the terminal status after the codex write succeeds", async () => {
    const payload: ExtractSettingsUpdateEntrySuggestionPayload = {
      description: "완료 기록 누락",
      sourceParagraphs: [{ paragraphIndex: 0, excerpt: "완료 row 없음" }],
    };
    const suggestion = createSuggestion({
      suggestionType: "update_entry",
      suggestedData: payload,
    });
    const updatedEntry = createEntry({ description: payload.description ?? null });

    suggestionsRepository.getByIdForWork.mockResolvedValue(suggestion);
    suggestionsRepository.claimResolution.mockResolvedValue({
      ...suggestion,
      status: "resolving",
    });
    updateCodexEntry.mockResolvedValue({ success: true, data: { entry: updatedEntry } });
    suggestionsRepository.completeResolution.mockResolvedValue(null);

    const result = await resolveSuggestionForWorkForUser(
      {
        workId: WORK_ID,
        suggestionId: suggestion.id,
        resolution: "approved",
      },
      {
        ...createContext(),
      },
    );

    expect(updateCodexEntry).toHaveBeenCalled();
    expect(suggestionsRepository.releaseResolution).not.toHaveBeenCalled();
    expect(result).toEqual({
      success: false,
      error: {
        code: "UNEXPECTED_ERROR",
        message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
      },
    });
  });
});
