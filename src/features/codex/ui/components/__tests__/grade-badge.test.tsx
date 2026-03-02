import { render, screen } from "@testing-library/react";
import { GradeBadge } from "@/features/codex/ui/components/grade-badge";

describe("GradeBadge", () => {
  it("renders grade text", () => {
    render(<GradeBadge grade="A" />);
    expect(screen.getByText("A")).toBeInTheDocument();
  });

  it("renders nothing when grade is undefined", () => {
    const { container } = render(<GradeBadge grade={undefined} />);
    expect(container.firstChild).toBeNull();
  });

  it("applies mono font class", () => {
    render(<GradeBadge grade="SSS" />);
    const badge = screen.getByText("SSS");
    expect(badge).toHaveClass("font-mono");
  });

  it("renders unknown grades with default style", () => {
    render(<GradeBadge grade="X" />);
    expect(screen.getByText("X")).toBeInTheDocument();
  });
});
