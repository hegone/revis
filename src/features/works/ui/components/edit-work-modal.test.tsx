import { render, screen } from "@testing-library/react";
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

