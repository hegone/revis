import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Work } from "@/core/types/work";
import { updateWorkAction } from "@/features/works/actions";
import { EditWorkModal } from "@/features/works/ui/components/edit-work-modal";

vi.mock("@/features/works/actions", () => ({
  updateWorkAction: vi.fn(),
}));

const mockWork: Work = {
  id: "w1",
  userId: "u1",
  title: "테스트 작품",
  genre: "fantasy",
  platform: "kakaopage",
  status: "active",
  settings: {},
  createdAt: "2026-02-27T00:00:00Z",
  updatedAt: "2026-02-27T00:00:00Z",
};

describe("EditWorkModal", () => {
  it("re-initializes form values when reopened for another work", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    const onUpdated = vi.fn();
    const nextWork: Work = {
      ...mockWork,
      id: "w2",
      title: "두 번째 작품",
      genre: "martial,modern",
      platform: "series,ridi",
    };

    const { rerender } = render(
      <EditWorkModal
        open
        onClose={onClose}
        onUpdated={onUpdated}
        work={mockWork}
      />,
    );

    const [titleInput] = screen.getAllByRole("textbox");
    await user.clear(titleInput);
    await user.type(titleInput, "임시 제목");
    expect(screen.getByDisplayValue("임시 제목")).toBeInTheDocument();

    rerender(
      <EditWorkModal
        open={false}
        onClose={onClose}
        onUpdated={onUpdated}
        work={mockWork}
      />,
    );

    rerender(
      <EditWorkModal
        open
        onClose={onClose}
        onUpdated={onUpdated}
        work={nextWork}
      />,
    );

    expect(screen.getByDisplayValue("두 번째 작품")).toBeInTheDocument();
  });

  it("calls onUpdated + onClose when updateWorkAction succeeds", async () => {
    const updatedWork: Work = { ...mockWork, title: "수정된 작품" };
    const actionResult = {
      success: true,
      data: { work: updatedWork },
    } satisfies Awaited<ReturnType<typeof updateWorkAction>>;
    vi.mocked(updateWorkAction).mockResolvedValueOnce(actionResult);

    const onClose = vi.fn();
    const onUpdated = vi.fn();

    render(
      <EditWorkModal
        open
        onClose={onClose}
        onUpdated={onUpdated}
        work={mockWork}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "수정하기" }));

    await waitFor(() => {
      expect(onUpdated).toHaveBeenCalledWith(updatedWork);
      expect(onClose).toHaveBeenCalled();
    });
  });

  it("shows an error and re-enables submit when updateWorkAction throws", async () => {
    vi.mocked(updateWorkAction).mockRejectedValueOnce(new Error("network"));

    render(
      <EditWorkModal
        open
        onClose={() => {}}
        onUpdated={() => {}}
        work={mockWork}
      />,
    );

    const submitButton = screen.getByRole("button", { name: "수정하기" });
    expect(submitButton).not.toBeDisabled();

    await userEvent.click(submitButton);

    expect(
      await screen.findByText(
        "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
      ),
    ).toBeInTheDocument();
    expect(submitButton).not.toBeDisabled();
  });
});
