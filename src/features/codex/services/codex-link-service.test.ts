import { describe, expect, it, vi } from "vitest";
import { updateEntryLinkForWorkForUser } from "./codex-link-service";
import type { CodexEntry, CodexEntryLink } from "@/core/types/codex";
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

