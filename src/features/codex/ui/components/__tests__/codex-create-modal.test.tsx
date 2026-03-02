import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ToastProvider } from "@/core/ui/toast";
import { createCodexEntryAction } from "@/features/codex/actions";
import { CodexCreateModal } from "@/features/codex/ui/components/codex-create-modal";

vi.mock("@/features/codex/actions", () => ({
  createCodexEntryAction: vi.fn(),
}));

function renderModal(props: Partial<React.ComponentProps<typeof CodexCreateModal>> = {}) {
  return render(
    <ToastProvider>
      <CodexCreateModal
        open
        onClose={() => {}}
        onCreated={() => {}}
        workId="work-1"
        {...props}
      />
    </ToastProvider>,
  );
}

describe("CodexCreateModal", () => {
  it("renders category selection on step 0", () => {
    renderModal();
    expect(screen.getByText("새 설정 등록")).toBeInTheDocument();
    expect(screen.getByText("인물")).toBeInTheDocument();
    expect(screen.getByText("장소")).toBeInTheDocument();
    expect(screen.getByText("아이템")).toBeInTheDocument();
  });

  it("advances to step 1 when category is selected", async () => {
    renderModal();
    await userEvent.click(screen.getByText("인물"));
    expect(screen.getByText("인물 등록")).toBeInTheDocument();
    expect(screen.getByText(/이름/)).toBeInTheDocument();
  });

  it("renders character-specific fields in step 1", async () => {
    renderModal();
    await userEvent.click(screen.getByText("인물"));
    expect(screen.getByText("외모")).toBeInTheDocument();
    expect(screen.getByText("성격")).toBeInTheDocument();
    expect(screen.getByText("소속")).toBeInTheDocument();
  });

  it("renders place-specific fields when place category is selected", async () => {
    renderModal();
    await userEvent.click(screen.getByText("장소"));
    expect(screen.getByText("위치")).toBeInTheDocument();
    expect(screen.getByText("특징")).toBeInTheDocument();
    expect(screen.getByText("분위기")).toBeInTheDocument();
  });

  it("goes back to step 0 when back button is clicked", async () => {
    renderModal();
    await userEvent.click(screen.getByText("인물"));
    expect(screen.getByText("인물 등록")).toBeInTheDocument();

    // Click the back arrow button
    const backButtons = screen.getAllByRole("button");
    const backBtn = backButtons.find((btn) =>
      btn.querySelector("svg"),
    );
    if (backBtn) {
      await userEvent.click(backBtn);
    }
    expect(screen.getByText("새 설정 등록")).toBeInTheDocument();
  });

  it("disables submit when name is empty", async () => {
    renderModal();
    await userEvent.click(screen.getByText("인물"));
    const submitButton = screen.getByRole("button", { name: "등록" });
    expect(submitButton).toBeDisabled();
  });

  it("calls createCodexEntryAction on submit", async () => {
    vi.mocked(createCodexEntryAction).mockResolvedValueOnce({
      success: true,
      data: {
        entry: {
          id: "new-1",
          workId: "work-1",
          category: "character",
          name: "테스트",
          description: null,
          attributes: {},
          speechSamples: [],
          status: "draft",
          firstEpisode: null,
          lastEpisode: null,
          createdAt: "2026-03-01",
          updatedAt: "2026-03-01",
        },
      },
    });

    const onCreated = vi.fn();
    renderModal({ onCreated });

    await userEvent.click(screen.getByText("인물"));
    const nameInput = screen.getByPlaceholderText("설정 이름");
    await userEvent.type(nameInput, "테스트");
    await userEvent.click(screen.getByRole("button", { name: "등록" }));

    expect(createCodexEntryAction).toHaveBeenCalledWith(
      expect.objectContaining({
        workId: "work-1",
        category: "character",
        name: "테스트",
      }),
    );
  });

  it("shows error when action fails", async () => {
    vi.mocked(createCodexEntryAction).mockResolvedValueOnce({
      success: false,
      error: { code: "PLAN_LIMIT_EXCEEDED", message: "한도 초과" },
    });

    renderModal();
    await userEvent.click(screen.getByText("인물"));
    const nameInput = screen.getByPlaceholderText("설정 이름");
    await userEvent.type(nameInput, "테스트");
    await userEvent.click(screen.getByRole("button", { name: "등록" }));

    expect(
      await screen.findByText(/플랜 한도에 도달했습니다/),
    ).toBeInTheDocument();
  });
});
