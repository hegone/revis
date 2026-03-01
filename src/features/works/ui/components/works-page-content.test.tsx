import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Work } from "@/core/types/work";
import { WorksPageContent } from "./works-page-content";

const mockPush = vi.fn();
const mockPrefetch = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, prefetch: mockPrefetch }),
}));

vi.mock("@/features/works/actions", () => ({
  archiveWorkAction: vi.fn(),
}));

vi.mock("@/features/works/ui/components/work-card", () => ({
  WorkCard: ({ work, onClick }: { work: Work; onClick: () => void }) => (
    <button type="button" onClick={onClick}>
      {work.title}
    </button>
  ),
}));

vi.mock("@/features/works/ui/components/create-work-modal", () => ({
  CreateWorkModal: () => null,
}));

vi.mock("@/features/works/ui/components/edit-work-modal", () => ({
  EditWorkModal: () => null,
}));

vi.mock("@/features/works/ui/components/plan-limit-banner", () => ({
  PlanLimitBanner: () => null,
}));

vi.mock("@/features/works/ui/components/archive-work-modal", () => ({
  ArchiveWorkModal: () => null,
}));

vi.mock("@/core/ui/empty-state", () => ({
  EmptyState: () => null,
}));

const mockWorks: Work[] = [
  {
    id: "w1",
    userId: "u1",
    title: "첫 작품",
    genre: "판타지",
    platform: "kakaopage",
    status: "active",
    settings: {},
    createdAt: "2026-03-01T00:00:00Z",
    updatedAt: "2026-03-01T00:00:00Z",
  },
  {
    id: "w2",
    userId: "u1",
    title: "두 번째 작품",
    genre: "무협",
    platform: "munpia",
    status: "active",
    settings: {},
    createdAt: "2026-03-01T00:00:00Z",
    updatedAt: "2026-03-01T00:00:00Z",
  },
];

describe("WorksPageContent", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("prefetches work detail routes for visible works", () => {
    render(<WorksPageContent works={mockWorks} userPlan="pro" />);

    expect(mockPrefetch).toHaveBeenCalledWith("/works/w1");
    expect(mockPrefetch).toHaveBeenCalledWith("/works/w2");
  });

  it("navigates to work detail when a work card is clicked", async () => {
    const user = userEvent.setup();

    render(<WorksPageContent works={mockWorks} userPlan="pro" />);

    await user.click(screen.getByRole("button", { name: "첫 작품" }));

    expect(mockPush).toHaveBeenCalledWith("/works/w1");
  });
});
