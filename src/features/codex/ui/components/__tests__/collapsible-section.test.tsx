import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CollapsibleSection } from "../collapsible-section";

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: vi.fn((key: string) => store[key] ?? null),
    setItem: vi.fn((key: string, value: string) => {
      store[key] = value;
    }),
    clear: () => {
      store = {};
    },
  };
})();
Object.defineProperty(window, "localStorage", { value: localStorageMock });

describe("CollapsibleSection", () => {
  beforeEach(() => {
    localStorageMock.clear();
    vi.clearAllMocks();
  });

  it("renders title and children when open", () => {
    render(
      <CollapsibleSection title="설명" sectionKey="desc">
        <p>내용</p>
      </CollapsibleSection>,
    );
    expect(screen.getByText("설명")).toBeInTheDocument();
    expect(screen.getByText("내용")).toBeInTheDocument();
  });

  it("collapses on title click", async () => {
    render(
      <CollapsibleSection title="설명" sectionKey="desc">
        <p>내용</p>
      </CollapsibleSection>,
    );
    await userEvent.click(screen.getByText("설명"));
    expect(screen.queryByText("내용")).not.toBeVisible();
  });

  it("persists collapsed state to localStorage", async () => {
    render(
      <CollapsibleSection
        title="설명"
        sectionKey="desc"
        storagePrefix="entry-123"
      >
        <p>내용</p>
      </CollapsibleSection>,
    );
    await userEvent.click(screen.getByText("설명"));
    expect(localStorageMock.setItem).toHaveBeenCalled();
  });
});
