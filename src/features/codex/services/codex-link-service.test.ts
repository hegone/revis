import { describe, expect, it, vi } from "vitest";
import {
  resolveLinkSuggestionForWorkForUser,
  updateEntryLinkForWorkForUser,
} from "./codex-link-service";
import type { CodexEntry, CodexEntryLink, CodexSuggestion } from "@/core/types/codex";
import type { AuthenticatedUser } from "@/core/auth/auth-session";

const USER: AuthenticatedUser = { id: "user-1", email: null };
const WORK_ID = "work-1";

function createEntry(id: string, category: CodexEntry["category"]): CodexEntry {
  return {
    id,
    workId: WORK_ID,
    category,
    name: id,
    description: null,
    attributes: {},
    speechSamples: [],
    status: "draft",
    firstEpisode: null,
    lastEpisode: null,
    createdAt: "2026-03-03T00:00:00Z",
    updatedAt: "2026-03-03T00:00:00Z",
  };
}

function createLink(input: Partial<CodexEntryLink> & Pick<CodexEntryLink, "id" | "fromEntryId" | "toEntryId">): CodexEntryLink {
  return {
    id: input.id,
    workId: WORK_ID,
    presetKey: input.presetKey ?? "related",
    fromEntryId: input.fromEntryId,
    toEntryId: input.toEntryId,
    properties: input.properties ?? {},
    description: input.description ?? null,
    startEpisode: input.startEpisode ?? null,
    endEpisode: input.endEpisode ?? null,
    source: input.source ?? "author",
    suggestionId: input.suggestionId ?? null,
    createdAt: input.createdAt ?? "2026-03-03T00:00:00Z",
    updatedAt: input.updatedAt ?? "2026-03-03T00:00:00Z",
  };
}

function createSuggestion(
  overrides: Partial<CodexSuggestion> = {},
): CodexSuggestion {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    workId: WORK_ID,
    jobId: null,
    episodeId: null,
    suggestionType: "new_relation",
    category: null,
    targetEntryId: "22222222-2222-4222-8222-222222222222",
    suggestedData: {
      toEntryId: "33333333-3333-4333-8333-333333333333",
      presetKey: "related",
    },
    reasoning: null,
    status: "pending",
    resolvedAt: null,
    createdAt: "2026-03-03T00:00:00Z",
    ...overrides,
  };
}

describe("updateEntryLinkForWorkForUser", () => {
  it("does not validate or overwrite properties when properties are not provided", async () => {
    const existing = createLink({
      id: "link-1",
      fromEntryId: "from-1",
      toEntryId: "to-1",
      presetKey: "related",
      properties: { legacyKey: "legacyValue" },
    });

    const codexRepository = {
      getCodexEntryByIdForWork: vi
        .fn()
        .mockImplementation(async (_client: unknown, _workId: string, entryId: string) => {
          if (entryId === existing.fromEntryId) return createEntry(entryId, "item");
          if (entryId === existing.toEntryId) return createEntry(entryId, "place");
          return null;
        }),
    };

    const entryLinksRepository = {
      getByIdForWork: vi.fn().mockResolvedValue(existing),
      listForWork: vi.fn(),
      listForEntry: vi.fn(),
      createForWork: vi.fn(),
      updateForWork: vi.fn().mockResolvedValue(createLink({ ...existing, description: "changed" })),
      deleteForWork: vi.fn(),
    };

    const suggestionsRepository = {
      getByIdForWork: vi.fn(),
      listPendingForWork: vi.fn(),
      updateStatus: vi.fn(),
      claimResolution: vi.fn(),
      completeResolution: vi.fn(),
      releaseResolution: vi.fn(),
    };

    const result = await updateEntryLinkForWorkForUser(
      { workId: WORK_ID, linkId: existing.id, description: "changed" },
      {
        supabaseClient: {} as never,
        user: USER,
        codexRepository,
        entryLinksRepository,
        suggestionsRepository,
      },
    );

    expect(result.success).toBe(true);
    expect(entryLinksRepository.updateForWork).toHaveBeenCalledTimes(1);

    const updateArg = (entryLinksRepository.updateForWork as unknown as { mock: { calls: unknown[][] } }).mock.calls[0]?.[3] as Record<
      string,
      unknown
    >;
    expect(updateArg).toMatchObject({ description: "changed" });
    expect("properties" in updateArg).toBe(false);
  });

  it("clears properties when switching preset without properties", async () => {
    const existing = createLink({
      id: "link-2",
      fromEntryId: "from-2",
      toEntryId: "to-2",
      presetKey: "has_skill",
      properties: { proficiency: "입문" },
    });

    const codexRepository = {
      getCodexEntryByIdForWork: vi
        .fn()
        .mockImplementation(async (_client: unknown, _workId: string, entryId: string) => {
          if (entryId === existing.fromEntryId) return createEntry(entryId, "character");
          if (entryId === existing.toEntryId) return createEntry(entryId, "skill");
          return null;
        }),
    };

    const entryLinksRepository = {
      getByIdForWork: vi.fn().mockResolvedValue(existing),
      listForWork: vi.fn(),
      listForEntry: vi.fn(),
      createForWork: vi.fn(),
      updateForWork: vi.fn().mockResolvedValue(createLink({ ...existing, presetKey: "related", properties: {} })),
      deleteForWork: vi.fn(),
    };

    const suggestionsRepository = {
      getByIdForWork: vi.fn(),
      listPendingForWork: vi.fn(),
      updateStatus: vi.fn(),
      claimResolution: vi.fn(),
      completeResolution: vi.fn(),
      releaseResolution: vi.fn(),
    };

    const result = await updateEntryLinkForWorkForUser(
      { workId: WORK_ID, linkId: existing.id, presetKey: "related" },
      {
        supabaseClient: {} as never,
        user: USER,
        codexRepository,
        entryLinksRepository,
        suggestionsRepository,
      },
    );

    expect(result.success).toBe(true);
    expect(entryLinksRepository.updateForWork).toHaveBeenCalledTimes(1);

    const updateArg = (entryLinksRepository.updateForWork as unknown as { mock: { calls: unknown[][] } }).mock.calls[0]?.[3] as Record<
      string,
      unknown
    >;
    expect(updateArg).toMatchObject({ presetKey: "related", properties: {} });
  });
});

describe("resolveLinkSuggestionForWorkForUser", () => {
  it("claims a relation suggestion, creates the link, and then finalizes it", async () => {
    const suggestion = createSuggestion();
    const codexRepository = {
      getCodexEntryByIdForWork: vi
        .fn()
        .mockImplementation(async (_client: unknown, _workId: string, entryId: string) => {
          if (entryId === suggestion.targetEntryId) return createEntry(entryId, "item");
          if (entryId === suggestion.suggestedData.toEntryId) return createEntry(entryId, "place");
          return null;
        }),
    };
    const entryLinksRepository = {
      getByIdForWork: vi.fn(),
      listForWork: vi.fn(),
      listForEntry: vi.fn(),
      createForWork: vi.fn().mockResolvedValue(
        createLink({
          id: "44444444-4444-4444-8444-444444444444",
          fromEntryId: suggestion.targetEntryId ?? "",
          toEntryId: suggestion.suggestedData.toEntryId as string,
          source: "ai",
          suggestionId: suggestion.id,
        }),
      ),
      updateForWork: vi.fn(),
      deleteForWork: vi.fn(),
    };
    const suggestionsRepository = {
      getByIdForWork: vi.fn().mockResolvedValue(suggestion),
      listPendingForWork: vi.fn(),
      updateStatus: vi.fn(),
      claimResolution: vi.fn().mockResolvedValue({ ...suggestion, status: "resolving" }),
      completeResolution: vi.fn().mockResolvedValue({ ...suggestion, status: "approved" }),
      releaseResolution: vi.fn(),
    };

    const result = await resolveLinkSuggestionForWorkForUser(
      { workId: WORK_ID, suggestionId: suggestion.id, resolution: "approved" },
      {
        supabaseClient: {} as never,
        user: USER,
        codexRepository,
        entryLinksRepository,
        suggestionsRepository,
      },
    );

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
    );
    expect(result.success).toBe(true);
  });

  it("releases a claimed relation suggestion when link creation fails", async () => {
    const suggestion = createSuggestion();
    const codexRepository = {
      getCodexEntryByIdForWork: vi
        .fn()
        .mockImplementation(async (_client: unknown, _workId: string, entryId: string) => {
          if (entryId === suggestion.targetEntryId) return createEntry(entryId, "item");
          if (entryId === suggestion.suggestedData.toEntryId) return createEntry(entryId, "place");
          return null;
        }),
    };
    const entryLinksRepository = {
      getByIdForWork: vi.fn(),
      listForWork: vi.fn(),
      listForEntry: vi.fn(),
      createForWork: vi.fn().mockRejectedValue(new Error("insert failed")),
      updateForWork: vi.fn(),
      deleteForWork: vi.fn(),
    };
    const suggestionsRepository = {
      getByIdForWork: vi.fn().mockResolvedValue(suggestion),
      listPendingForWork: vi.fn(),
      updateStatus: vi.fn(),
      claimResolution: vi.fn().mockResolvedValue({ ...suggestion, status: "resolving" }),
      completeResolution: vi.fn(),
      releaseResolution: vi.fn().mockResolvedValue({ ...suggestion, status: "pending" }),
    };

    const result = await resolveLinkSuggestionForWorkForUser(
      { workId: WORK_ID, suggestionId: suggestion.id, resolution: "approved" },
      {
        supabaseClient: {} as never,
        user: USER,
        codexRepository,
        entryLinksRepository,
        suggestionsRepository,
      },
    );

    expect(suggestionsRepository.releaseResolution).toHaveBeenCalledWith(
      expect.anything(),
      WORK_ID,
      suggestion.id,
    );
    expect(suggestionsRepository.completeResolution).not.toHaveBeenCalled();
    expect(result.success).toBe(false);
  });

  it("does not release the relation claim when an error happens before this request acquires it", async () => {
    const suggestion = createSuggestion();
    const codexRepository = {
      getCodexEntryByIdForWork: vi.fn(),
    };
    const entryLinksRepository = {
      getByIdForWork: vi.fn(),
      listForWork: vi.fn(),
      listForEntry: vi.fn(),
      createForWork: vi.fn(),
      updateForWork: vi.fn(),
      deleteForWork: vi.fn(),
    };
    const suggestionsRepository = {
      getByIdForWork: vi
        .fn()
        .mockResolvedValueOnce(suggestion)
        .mockRejectedValueOnce(new Error("reload failed")),
      listPendingForWork: vi.fn(),
      updateStatus: vi.fn(),
      claimResolution: vi.fn().mockResolvedValue(null),
      completeResolution: vi.fn(),
      releaseResolution: vi.fn(),
    };

    const result = await resolveLinkSuggestionForWorkForUser(
      { workId: WORK_ID, suggestionId: suggestion.id, resolution: "approved" },
      {
        supabaseClient: {} as never,
        user: USER,
        codexRepository,
        entryLinksRepository,
        suggestionsRepository,
      },
    );

    expect(suggestionsRepository.releaseResolution).not.toHaveBeenCalled();
    expect(result).toEqual({
      success: false,
      error: {
        code: "UNEXPECTED_ERROR",
        message: "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
      },
    });
  });

  it("retries the relation claim when a failed claim is re-read as pending after another resolver releases it", async () => {
    const suggestion = createSuggestion();
    const codexRepository = {
      getCodexEntryByIdForWork: vi.fn(),
    };
    const entryLinksRepository = {
      getByIdForWork: vi.fn(),
      listForWork: vi.fn(),
      listForEntry: vi.fn(),
      createForWork: vi.fn(),
      updateForWork: vi.fn(),
      deleteForWork: vi.fn(),
    };
    const suggestionsRepository = {
      getByIdForWork: vi
        .fn()
        .mockResolvedValueOnce(suggestion)
        .mockResolvedValueOnce({ ...suggestion, status: "pending" }),
      listPendingForWork: vi.fn(),
      updateStatus: vi.fn(),
      claimResolution: vi
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ ...suggestion, status: "resolving" }),
      completeResolution: vi.fn().mockResolvedValue({ ...suggestion, status: "rejected" }),
      releaseResolution: vi.fn(),
    };

    const result = await resolveLinkSuggestionForWorkForUser(
      { workId: WORK_ID, suggestionId: suggestion.id, resolution: "rejected" },
      {
        supabaseClient: {} as never,
        user: USER,
        codexRepository,
        entryLinksRepository,
        suggestionsRepository,
      },
    );

    expect(suggestionsRepository.claimResolution).toHaveBeenCalledTimes(2);
    expect(suggestionsRepository.releaseResolution).not.toHaveBeenCalled();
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

  it("keeps a relation suggestion claimed when completion fails after the link write succeeds", async () => {
    const suggestion = createSuggestion();
    const codexRepository = {
      getCodexEntryByIdForWork: vi
        .fn()
        .mockImplementation(async (_client: unknown, _workId: string, entryId: string) => {
          if (entryId === suggestion.targetEntryId) return createEntry(entryId, "item");
          if (entryId === suggestion.suggestedData.toEntryId) return createEntry(entryId, "place");
          return null;
        }),
    };
    const entryLinksRepository = {
      getByIdForWork: vi.fn(),
      listForWork: vi.fn(),
      listForEntry: vi.fn(),
      createForWork: vi.fn().mockResolvedValue(
        createLink({
          id: "44444444-4444-4444-8444-444444444444",
          fromEntryId: suggestion.targetEntryId ?? "",
          toEntryId: suggestion.suggestedData.toEntryId as string,
          source: "ai",
          suggestionId: suggestion.id,
        }),
      ),
      updateForWork: vi.fn(),
      deleteForWork: vi.fn(),
    };
    const suggestionsRepository = {
      getByIdForWork: vi.fn().mockResolvedValue(suggestion),
      listPendingForWork: vi.fn(),
      updateStatus: vi.fn(),
      claimResolution: vi.fn().mockResolvedValue({ ...suggestion, status: "resolving" }),
      completeResolution: vi.fn().mockRejectedValue(new Error("finalize failed")),
      releaseResolution: vi.fn(),
    };

    const result = await resolveLinkSuggestionForWorkForUser(
      { workId: WORK_ID, suggestionId: suggestion.id, resolution: "approved" },
      {
        supabaseClient: {} as never,
        user: USER,
        codexRepository,
        entryLinksRepository,
        suggestionsRepository,
      },
    );

    expect(entryLinksRepository.createForWork).toHaveBeenCalled();
    expect(suggestionsRepository.releaseResolution).not.toHaveBeenCalled();
    expect(result.success).toBe(false);
  });

  it("returns an unexpected error when relation completion cannot record the terminal status after link creation", async () => {
    const suggestion = createSuggestion();
    const codexRepository = {
      getCodexEntryByIdForWork: vi
        .fn()
        .mockImplementation(async (_client: unknown, _workId: string, entryId: string) => {
          if (entryId === suggestion.targetEntryId) return createEntry(entryId, "item");
          if (entryId === suggestion.suggestedData.toEntryId) return createEntry(entryId, "place");
          return null;
        }),
    };
    const entryLinksRepository = {
      getByIdForWork: vi.fn(),
      listForWork: vi.fn(),
      listForEntry: vi.fn(),
      createForWork: vi.fn().mockResolvedValue(
        createLink({
          id: "55555555-5555-4555-8555-555555555555",
          fromEntryId: suggestion.targetEntryId ?? "",
          toEntryId: suggestion.suggestedData.toEntryId as string,
          source: "ai",
          suggestionId: suggestion.id,
        }),
      ),
      updateForWork: vi.fn(),
      deleteForWork: vi.fn(),
    };
    const suggestionsRepository = {
      getByIdForWork: vi.fn().mockResolvedValue(suggestion),
      listPendingForWork: vi.fn(),
      updateStatus: vi.fn(),
      claimResolution: vi.fn().mockResolvedValue({ ...suggestion, status: "resolving" }),
      completeResolution: vi.fn().mockResolvedValue(null),
      releaseResolution: vi.fn(),
    };

    const result = await resolveLinkSuggestionForWorkForUser(
      { workId: WORK_ID, suggestionId: suggestion.id, resolution: "approved" },
      {
        supabaseClient: {} as never,
        user: USER,
        codexRepository,
        entryLinksRepository,
        suggestionsRepository,
      },
    );

    expect(entryLinksRepository.createForWork).toHaveBeenCalled();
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
