import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ToastProvider } from "@/core/ui/toast";
import type { CodexEntry } from "@/core/types/codex";
import { QuickCreateModal } from "../quick-create-modal";
import { listCodexEntriesAction } from "@/features/codex/actions";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/features/codex/actions", () => ({
  quickCreateEntryAction: vi.fn(),
  createEntryLinkAction: vi.fn(),
  listCodexEntriesAction: vi.fn().mockResolvedValue({ success: true, data: { entries: [] } }),
}));

function createEntryFixture(id: string, name: string): CodexEntry {
  return {
    id,
    workId: "work-1",
    category: "character",
    name,
    description: "",
    attributes: {},
    speechSamples: [],
    status: "confirmed",
    firstEpisode: null,
    lastEpisode: null,
    createdAt: "2026-03-01T00:00:00Z",
    updatedAt: "2026-03-01T00:00:00Z",
  };
}

describe("QuickCreateModal", () => {
  it("syncs initialName only on open transition and preserves edits while open", async () => {
    const onClose = vi.fn();
    const onCreated = vi.fn();
    const user = userEvent.setup();

    const { rerender } = render(
      <ToastProvider>
        <QuickCreateModal
          open={false}
          onClose={onClose}
          workId="work-1"
          initialCategory="character"
          onCreated={onCreated}
        />
      </ToastProvider>,
    );

    rerender(
      <ToastProvider>
        <QuickCreateModal
          open
          onClose={onClose}
          workId="work-1"
          initialCategory="character"
          initialName="초기 이름"
          onCreated={onCreated}
        />
      </ToastProvider>,
    );

    const nameInput = await screen.findByPlaceholderText("등장인물 이름을 입력하세요...");
    await waitFor(() => expect(nameInput).toHaveValue("초기 이름"));

    await user.clear(nameInput);
    await user.type(nameInput, "사용자 수정");

    rerender(
      <ToastProvider>
        <QuickCreateModal
          open
          onClose={onClose}
          workId="work-1"
          initialCategory="character"
          initialName="새 초기 이름"
          onCreated={onCreated}
        />
      </ToastProvider>,
    );

    expect(nameInput).toHaveValue("사용자 수정");

    rerender(
      <ToastProvider>
        <QuickCreateModal
          open={false}
          onClose={onClose}
          workId="work-1"
          initialCategory="character"
          initialName="새 초기 이름"
          onCreated={onCreated}
        />
      </ToastProvider>,
    );

    rerender(
      <ToastProvider>
        <QuickCreateModal
          open
          onClose={onClose}
          workId="work-1"
          initialCategory="character"
          initialName="재오픈 이름"
          onCreated={onCreated}
        />
      </ToastProvider>,
    );

    await waitFor(() => {
      expect(screen.getByPlaceholderText("등장인물 이름을 입력하세요...")).toHaveValue("재오픈 이름");
    });
  });

  it("keeps relation entry cache across close and reopen while refetch is pending", async () => {
    const onClose = vi.fn();
    const onCreated = vi.fn();
    const user = userEvent.setup();

    const listEntriesMock = vi.mocked(listCodexEntriesAction);
    listEntriesMock.mockReset();
    listEntriesMock
      .mockResolvedValueOnce({
        success: true,
        data: { entries: [createEntryFixture("entry-1", "재오픈 캐시 대상")] },
      })
      .mockImplementationOnce(() => new Promise(() => {}));

    const { rerender } = render(
      <ToastProvider>
        <QuickCreateModal
          open={false}
          onClose={onClose}
          workId="work-1"
          initialCategory="character"
          onCreated={onCreated}
        />
      </ToastProvider>,
    );

    rerender(
      <ToastProvider>
        <QuickCreateModal
          open
          onClose={onClose}
          workId="work-1"
          initialCategory="character"
          onCreated={onCreated}
        />
      </ToastProvider>,
    );

    await waitFor(() => expect(listEntriesMock).toHaveBeenCalledTimes(1));
    await user.click(screen.getByRole("button", { name: "관계 추가" }));
    expect(await screen.findByRole("button", { name: "재오픈 캐시 대상" })).toBeInTheDocument();

    rerender(
      <ToastProvider>
        <QuickCreateModal
          open={false}
          onClose={onClose}
          workId="work-1"
          initialCategory="character"
          onCreated={onCreated}
        />
      </ToastProvider>,
    );

    rerender(
      <ToastProvider>
        <QuickCreateModal
          open
          onClose={onClose}
          workId="work-1"
          initialCategory="character"
          onCreated={onCreated}
        />
      </ToastProvider>,
    );

    await waitFor(() => expect(listEntriesMock).toHaveBeenCalledTimes(2));
    await user.click(screen.getByRole("button", { name: "관계 추가" }));
    expect(screen.getByRole("button", { name: "재오픈 캐시 대상" })).toBeInTheDocument();
  });
});
