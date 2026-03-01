import { render, screen } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { WorkCard } from "@/features/works/ui/components/work-card";
import type { Work } from "@/core/types/work";

const mockWork: Work = {
  id: "w1",
  userId: "u1",
  title: "그림자 검의 전설",
  genre: "hunter",
  platform: "kakaopage",
  status: "active",
  settings: {},
  createdAt: "2026-02-27T00:00:00Z",
  updatedAt: "2026-02-27T00:00:00Z",
};

describe("WorkCard", () => {
  it("renders work title", () => {
    render(<WorkCard work={mockWork} episodeCount={247} charCount={1482000} onClick={() => {}} />);
    expect(screen.getByText("그림자 검의 전설")).toBeInTheDocument();
  });

  it("displays genre and platform text", () => {
    render(<WorkCard work={mockWork} episodeCount={247} charCount={1482000} onClick={() => {}} />);
    expect(screen.getByText("헌터물 · 카카오페이지")).toBeInTheDocument();
  });

  it("displays episode count", () => {
    render(<WorkCard work={mockWork} episodeCount={247} charCount={1482000} onClick={() => {}} />);
    expect(screen.getByText("247")).toBeInTheDocument();
  });

  it("calls onClick when clicked", async () => {
    const onClick = vi.fn();
    const { container } = render(
      <WorkCard work={mockWork} episodeCount={247} charCount={1482000} onClick={onClick} />,
    );
    const userEvent = (await import("@testing-library/user-event")).default;
    await userEvent.click(container.firstChild as Element);
    expect(onClick).toHaveBeenCalled();
  });

  it("does not trigger card navigation when pressing Enter on nested actions", () => {
    const onClick = vi.fn();
    const onEdit = vi.fn();
    render(
      <WorkCard
        work={mockWork}
        episodeCount={247}
        charCount={1482000}
        onClick={onClick}
        onEdit={onEdit}
      />,
    );

    fireEvent.keyDown(screen.getByLabelText("작품 수정"), { key: "Enter" });
    expect(onClick).not.toHaveBeenCalled();
  });
});
