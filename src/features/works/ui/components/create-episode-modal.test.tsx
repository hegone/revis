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
});
