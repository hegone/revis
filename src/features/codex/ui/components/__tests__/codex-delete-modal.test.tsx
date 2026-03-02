import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { CodexEntry } from "@/core/types/codex";
import { ToastProvider } from "@/core/ui/toast";
import { deleteCodexEntryAction } from "@/features/codex/actions";
import { CodexDeleteModal } from "@/features/codex/ui/components/codex-delete-modal";

vi.mock("@/features/codex/actions", () => ({
  deleteCodexEntryAction: vi.fn(),
}));

const MOCK_ENTRY: CodexEntry = {
  id: "entry-1",
  workId: "work-1",
  category: "character",
  name: "강하늘",
  description: null,
  attributes: {},
  speechSamples: [],
  status: "confirmed",
  firstEpisode: null,
  lastEpisode: null,
  createdAt: "2026-01-01",
  updatedAt: "2026-03-01",
};

function renderModal(props: Partial<React.ComponentProps<typeof CodexDeleteModal>> = {}) {
  return render(
    <ToastProvider>
      <CodexDeleteModal
        open
        onClose={() => {}}
        onDeleted={() => {}}
        entry={MOCK_ENTRY}
        workId="work-1"
        changelogCount={5}
        {...props}
      />
    </ToastProvider>,
  );
}

describe("CodexDeleteModal", () => {
  it("renders entry name and category", () => {
    renderModal();
    expect(screen.getByText(/강하늘/)).toBeInTheDocument();
    expect(screen.getByText(/인물/)).toBeInTheDocument();
  });

  it("displays changelog count", () => {
    renderModal();
    expect(screen.getByText(/변경 이력 5건/)).toBeInTheDocument();
  });

  it("shows irreversibility warning", () => {
    renderModal();
    expect(screen.getByText(/되돌릴 수 없습니다/)).toBeInTheDocument();
  });

  it("calls onClose when cancel is clicked", async () => {
    const onClose = vi.fn();
    renderModal({ onClose });
    await userEvent.click(screen.getByRole("button", { name: "취소" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("calls deleteCodexEntryAction on confirm", async () => {
    vi.mocked(deleteCodexEntryAction).mockResolvedValueOnce({
      success: true,
      data: { deleted: true },
    });

    const onDeleted = vi.fn();
    renderModal({ onDeleted });
    await userEvent.click(screen.getByRole("button", { name: "삭제" }));

    expect(deleteCodexEntryAction).toHaveBeenCalledWith({
      workId: "work-1",
      entryId: "entry-1",
    });
  });

  it("shows error toast when delete fails", async () => {
    vi.mocked(deleteCodexEntryAction).mockResolvedValueOnce({
      success: false,
      error: { code: "UNEXPECTED_ERROR", message: "삭제 실패" },
    });

    renderModal();
    await userEvent.click(screen.getByRole("button", { name: "삭제" }));

    expect(await screen.findByText("삭제 실패")).toBeInTheDocument();
  });

  it("renders nothing when entry is null", () => {
    const { container } = render(
      <ToastProvider>
        <CodexDeleteModal
          open
          onClose={() => {}}
          onDeleted={() => {}}
          entry={null}
          workId="work-1"
          changelogCount={0}
        />
      </ToastProvider>,
    );
    expect(container.querySelector("[role='dialog']")).not.toBeInTheDocument();
  });
});
