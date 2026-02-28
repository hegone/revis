import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import { AssistantSidebar } from "./assistant-sidebar";

const defaultProps = {
  isOpen: true,
  activeTab: "codex" as const,
  onTabChange: vi.fn(),
};

describe("AssistantSidebar", () => {
  it("renders all three tabs", () => {
    render(<AssistantSidebar {...defaultProps} />);

    expect(screen.getByText("코덱스")).toBeInTheDocument();
    expect(screen.getByText("모순")).toBeInTheDocument();
    expect(screen.getByText("복선")).toBeInTheDocument();
  });

  it("shows badge counts on tabs", () => {
    render(<AssistantSidebar {...defaultProps} />);

    expect(screen.getByText("12")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
  });

  it("shows codex content by default", () => {
    render(<AssistantSidebar {...defaultProps} activeTab="codex" />);

    expect(screen.getByText("김서연 (주인공)")).toBeInTheDocument();
    expect(screen.getByText("파멸의 검")).toBeInTheDocument();
    expect(screen.getByText("캐릭터")).toBeInTheDocument();
    expect(screen.getByText("아이템")).toBeInTheDocument();
  });

  it("shows contradiction content when tab is active", () => {
    render(<AssistantSidebar {...defaultProps} activeTab="contradiction" />);

    expect(screen.getByText("서연의 나이 불일치")).toBeInTheDocument();
    expect(screen.getByText("높음")).toBeInTheDocument();
    expect(screen.getByText("검의 이름 변경")).toBeInTheDocument();
    expect(screen.getByText("보통")).toBeInTheDocument();
  });

  it("shows foreshadow content when tab is active", () => {
    render(<AssistantSidebar {...defaultProps} activeTab="foreshadow" />);

    expect(screen.getByText("서연의 출생 비밀")).toBeInTheDocument();
    expect(screen.getByText("진행")).toBeInTheDocument();
    expect(screen.getByText("40%")).toBeInTheDocument();
    expect(screen.getByText("+ 복선 등록")).toBeInTheDocument();
  });

  it("calls onTabChange when clicking a tab", async () => {
    const onTabChange = vi.fn();
    render(
      <AssistantSidebar {...defaultProps} onTabChange={onTabChange} />,
    );

    await userEvent.click(screen.getByText("모순"));
    expect(onTabChange).toHaveBeenCalledWith("contradiction");

    await userEvent.click(screen.getByText("복선"));
    expect(onTabChange).toHaveBeenCalledWith("foreshadow");
  });

  it("collapses when isOpen is false", () => {
    render(<AssistantSidebar {...defaultProps} isOpen={false} />);

    const sidebar = screen.getByTestId("assistant-sidebar");
    expect(sidebar).toHaveStyle({ width: "0px" });
  });

  it("has 290px width when open", () => {
    render(<AssistantSidebar {...defaultProps} isOpen={true} />);

    const sidebar = screen.getByTestId("assistant-sidebar");
    expect(sidebar).toHaveStyle({ width: "290px" });
  });
});
