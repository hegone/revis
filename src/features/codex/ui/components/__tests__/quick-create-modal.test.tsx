import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ToastProvider } from "@/core/ui/toast";
import { QuickCreateModal } from "../quick-create-modal";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/features/codex/actions", () => ({
  quickCreateEntryAction: vi.fn(),
  createEntryLinkAction: vi.fn(),
  listCodexEntriesAction: vi.fn().mockResolvedValue({ success: true, data: { entries: [] } }),
}));

describe("QuickCreateModal", () => {
  it("syncs initialName only on open transition and preserves edits while open", async () => {
    const onClose = vi.fn();
    const onCreated = vi.fn();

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

    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, "사용자 수정");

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
});
