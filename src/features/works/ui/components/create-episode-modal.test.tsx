import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CreateEpisodeModal } from "@/features/works/ui/components/create-episode-modal";

describe("CreateEpisodeModal", () => {
  it("renders episode number badge", () => {
    render(
      <CreateEpisodeModal
        open
        onClose={() => {}}
        onSubmit={async () => ({ success: true })}
        nextEpisodeNumber={248}
      />,
    );
    expect(screen.getByText("248화")).toBeInTheDocument();
  });

  it("renders title input", () => {
    render(
      <CreateEpisodeModal
        open
        onClose={() => {}}
        onSubmit={async () => ({ success: true })}
        nextEpisodeNumber={1}
      />,
    );
    expect(screen.getByText("새 회차")).toBeInTheDocument();
  });

  it("calls onClose when cancel button clicked", async () => {
    const onClose = vi.fn();
    render(
      <CreateEpisodeModal
        open
        onClose={onClose}
        onSubmit={async () => ({ success: true })}
        nextEpisodeNumber={1}
      />,
    );
    await userEvent.click(screen.getByText("취소"));
    expect(onClose).toHaveBeenCalled();
  });

  it("shows an error when onSubmit returns success false", async () => {
    render(
      <CreateEpisodeModal
        open
        onClose={() => {}}
        onSubmit={async () => ({
          success: false,
          error: { message: "같은 작품에 이미 존재하는 회차 번호입니다." },
        })}
        nextEpisodeNumber={1}
      />,
    );

    await userEvent.click(
      screen.getByRole("button", { name: "만들고 에디터 열기" }),
    );

    expect(
      await screen.findByText("같은 작품에 이미 존재하는 회차 번호입니다."),
    ).toBeInTheDocument();
  });

  it("shows an error and re-enables submit when onSubmit throws", async () => {
    render(
      <CreateEpisodeModal
        open
        onClose={() => {}}
        onSubmit={async () => {
          throw new Error("network");
        }}
        nextEpisodeNumber={1}
      />,
    );

    const submitButton = screen.getByRole("button", {
      name: "만들고 에디터 열기",
    });

    await userEvent.click(submitButton);

    expect(
      await screen.findByText(
        "요청 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
      ),
    ).toBeInTheDocument();
    expect(submitButton).not.toBeDisabled();
  });
});
