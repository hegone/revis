import { render, screen, fireEvent } from "@testing-library/react";
import { CodexHeader } from "@/features/codex/ui/components/codex-header";

describe("CodexHeader (IME)", () => {
  it("updates search during composition updates", () => {
    const onSearchChange = vi.fn();

    render(
      <CodexHeader
        search=""
        onSearchChange={onSearchChange}
        statusFilter="all"
        onStatusFilterChange={() => {}}
        viewMode="grid"
        onViewModeChange={() => {}}
        showViewToggle={false}
        epFrom=""
        epTo=""
        onEpFromChange={() => {}}
        onEpToChange={() => {}}
        onCreateClick={() => {}}
        matchingEntries={[]}
        onQuickSelect={() => {}}
      />,
    );

    const input = screen.getByLabelText("코덱스 설정 검색");

    fireEvent.compositionUpdate(input, { target: { value: "홍" } });
    expect(onSearchChange).toHaveBeenCalledWith("홍");
  });
});

