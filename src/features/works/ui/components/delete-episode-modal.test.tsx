import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DeleteEpisodeModal } from "@/features/works/ui/components/delete-episode-modal";

describe("DeleteEpisodeModal", () => {
  it("renders confirmation text", () => {
    render(
      <DeleteEpisodeModal
        open
        onClose={() => {}}
        onConfirm={async () => ({ success: true })}
      />,
    );
    expect(screen.getByText("회차를 삭제할까요?")).toBeInTheDocument();
  });

  it("renders warning about irreversibility", () => {
    render(
      <DeleteEpisodeModal
        open
        onClose={() => {}}
        onConfirm={async () => ({ success: true })}
      />,
    );
    expect(screen.getByText(/삭제된 회차는 복구할 수 없어요/)).toBeInTheDocument();
  });

  it("calls onConfirm when delete button clicked", async () => {
    const onConfirm = vi.fn().mockResolvedValue({ success: true });
    render(<DeleteEpisodeModal open onClose={() => {}} onConfirm={onConfirm} />);
    await userEvent.click(screen.getByText("삭제"));
    expect(onConfirm).toHaveBeenCalled();
  });

  it("calls onClose when cancel button clicked", async () => {
    const onClose = vi.fn();
    render(
      <DeleteEpisodeModal
        open
        onClose={onClose}
        onConfirm={async () => ({ success: true })}
      />,
    );
    await userEvent.click(screen.getByText("취소"));
    expect(onClose).toHaveBeenCalled();
  });

  it("shows an error when onConfirm returns success false", async () => {
    render(
      <DeleteEpisodeModal
        open
        onClose={() => {}}
        onConfirm={async () => ({
          success: false,
          error: { message: "회차를 찾을 수 없습니다." },
        })}
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "삭제" }));

    expect(await screen.findByText("회차를 찾을 수 없습니다.")).toBeInTheDocument();
  });

  it("shows an error and re-enables delete when onConfirm throws", async () => {
    const onConfirm = vi.fn().mockRejectedValueOnce(new Error("network"));
    render(<DeleteEpisodeModal open onClose={() => {}} onConfirm={onConfirm} />);

    const deleteButton = screen.getByRole("button", { name: "삭제" });
    await userEvent.click(deleteButton);

    expect(
      await screen.findByText(
        "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
      ),
    ).toBeInTheDocument();
    expect(deleteButton).not.toBeDisabled();
  });
});
