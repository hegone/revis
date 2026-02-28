import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ArchiveWorkModal } from "@/features/works/ui/components/archive-work-modal";

describe("ArchiveWorkModal", () => {
  it("calls onConfirm and does not show an error on success", async () => {
    const onConfirm = vi.fn().mockResolvedValue({ success: true });

    render(
      <ArchiveWorkModal
        open
        onClose={() => {}}
        onConfirm={onConfirm}
        workTitle="테스트 작품"
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "보관하기" }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("작품 보관에 실패했습니다.")).not.toBeInTheDocument();
  });

  it("surfaces structured failures from onConfirm", async () => {
    render(
      <ArchiveWorkModal
        open
        onClose={() => {}}
        onConfirm={async () => ({
          success: false,
          error: { message: "작품을 찾을 수 없습니다." },
        })}
        workTitle="테스트 작품"
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "보관하기" }));

    expect(await screen.findByText("작품을 찾을 수 없습니다.")).toBeInTheDocument();
  });
});
