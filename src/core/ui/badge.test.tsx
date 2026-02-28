import { render, screen } from "@testing-library/react";
import { Badge } from "@/core/ui/badge";

describe("Badge", () => {
  it("renders children text", () => {
    render(<Badge>판타지</Badge>);
    expect(screen.getByText("판타지")).toBeInTheDocument();
  });

  it("applies variant classes", () => {
    render(<Badge variant="success">완료</Badge>);
    const badge = screen.getByText("완료");
    expect(badge).toHaveClass("bg-success/10");
  });
});
