import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import type { CodexEntry, RelationPreset } from "@/core/types/codex";
import { createEntryLinkAction, listCodexEntriesAction } from "@/features/codex/actions";
import {
  CODEX_ENTRY_CREATION_CATEGORIES,
  useCodexEntryCreationFlow,
} from "../use-codex-entry-creation-flow";

vi.mock("@/features/codex/actions", () => ({
  createEntryLinkAction: vi.fn(),
  listCodexEntriesAction: vi.fn(),
}));

const PRESETS: RelationPreset[] = [
  {
    key: "related",
    label: "관련",
    reverseLabel: "관련",
    fromCategories: ["character"],
    toCategories: ["character", "place"],
    propertyFields: [],
  },
];

function createEntryFixture(id: string): CodexEntry {
  return {
    id,
    workId: "work-1",
    category: "character",
    name: "홍길동",
    description: null,
    attributes: {},
    speechSamples: [],
    status: "confirmed",
    firstEpisode: null,
    lastEpisode: null,
    createdAt: "2026-03-01T00:00:00Z",
    updatedAt: "2026-03-01T00:00:00Z",
  };
}

describe("useCodexEntryCreationFlow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("exposes the canonical category list", () => {
    expect(CODEX_ENTRY_CREATION_CATEGORIES).toEqual([
      "character",
      "place",
      "item",
      "skill",
      "organization",
      "event",
      "faction",
      "race",
      "rule",
      "timeline",
      "quest",
      "title",
    ]);
  });

  it("submits trimmed payload and creates pending links", async () => {
    const addToast = vi.fn();
    const onCreated = vi.fn();
    const createEntryAction = vi.fn().mockResolvedValue({
      success: true,
      data: { entry: createEntryFixture("entry-1") },
    });
    vi.mocked(createEntryLinkAction).mockResolvedValue({
      success: true,
      data: { link: { id: "link-1" } },
    } as never);

    const { result } = renderHook(() =>
      useCodexEntryCreationFlow({
        workId: "work-1",
        presets: PRESETS,
        addToast,
        actionContext: "codex_new_entry_page",
        createEntryAction,
      }),
    );

    act(() => {
      result.current.addAvailableEntry({
        id: "target-1",
        name: "백운산",
        category: "place",
      });
      result.current.addPendingLink({
        presetKey: "related",
        toEntryId: "target-1",
        properties: { tone: "긴장" },
        description: "  메모  ",
        startEpisode: 1,
        endEpisode: 3,
      });
    });

    await act(async () => {
      await result.current.submitEntryCreation({
        selectedCategory: "character",
        entryName: "  홍길동  ",
        description: "  의적의 수장  ",
        onCreated,
      });
    });

    expect(createEntryAction).toHaveBeenCalledWith({
      workId: "work-1",
      category: "character",
      name: "홍길동",
      description: "의적의 수장",
    });
    expect(createEntryLinkAction).toHaveBeenCalledWith({
      workId: "work-1",
      fromEntryId: "entry-1",
      toEntryId: "target-1",
      presetKey: "related",
      properties: { tone: "긴장" },
      description: "  메모  ",
      startEpisode: 1,
      endEpisode: 3,
    });
    expect(onCreated).toHaveBeenCalledWith(expect.objectContaining({ id: "entry-1" }));
    expect(addToast).toHaveBeenCalledWith("설정이 생성되었습니다.", "success");
  });

  it("shows plan-limit toast when creation fails", async () => {
    const addToast = vi.fn();
    const createEntryAction = vi.fn().mockResolvedValue({
      success: false,
      error: { code: "PLAN_LIMIT_EXCEEDED", message: "제한 초과" },
    });

    const { result } = renderHook(() =>
      useCodexEntryCreationFlow({
        workId: "work-1",
        presets: PRESETS,
        addToast,
        actionContext: "codex_new_entry_page",
        createEntryAction,
      }),
    );

    await act(async () => {
      await result.current.submitEntryCreation({
        selectedCategory: "character",
        entryName: "홍길동",
        onCreated: vi.fn(),
      });
    });

    expect(createEntryLinkAction).not.toHaveBeenCalled();
    expect(addToast).toHaveBeenCalledWith("플랜 한도에 도달했습니다.", "error");
    expect(result.current.creating).toBe(false);
  });

  it("loads available entries and resolves pending link labels", async () => {
    const createEntryAction = vi.fn();
    vi.mocked(listCodexEntriesAction).mockResolvedValue({
      success: true,
      data: { entries: [createEntryFixture("target-2")] },
    } as never);

    const { result } = renderHook(() =>
      useCodexEntryCreationFlow({
        workId: "work-1",
        presets: PRESETS,
        addToast: vi.fn(),
        actionContext: "codex_new_entry_page",
        createEntryAction,
      }),
    );

    await act(async () => {
      await result.current.loadAvailableEntries();
    });

    act(() => {
      result.current.addPendingLink({
        presetKey: "related",
        toEntryId: "target-2",
        properties: {},
      });
    });

    expect(result.current.resolvedPendingLinks).toEqual([
      {
        presetLabel: "관련",
        targetName: "홍길동",
        targetCategory: "character",
      },
    ]);
  });

  it("returns null and shows a toast when inline target creation throws", async () => {
    const addToast = vi.fn();
    const inlineCreateAction = vi.fn().mockRejectedValue(new Error("network"));

    const { result } = renderHook(() =>
      useCodexEntryCreationFlow({
        workId: "work-1",
        presets: PRESETS,
        addToast,
        actionContext: "codex_new_entry_page",
        createEntryAction: vi.fn(),
        inlineCreateAction,
      }),
    );

    let created: Awaited<ReturnType<typeof result.current.createInlineEntry>> | undefined;
    await act(async () => {
      created = await result.current.createInlineEntry({
        name: "새 항목",
        category: "place",
      });
    });

    expect(created).toBeNull();
    expect(addToast).toHaveBeenCalledWith("항목 생성에 실패했습니다.", "error");
  });
});
