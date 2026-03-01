import { render, screen } from "@testing-library/react";

const mockRequireAuth = vi.fn();
vi.mock("@/core/auth/auth-session", () => ({
  requireAuth: (...args: unknown[]) => mockRequireAuth(...args),
}));

const mockNotFound = vi.fn();
vi.mock("next/navigation", () => ({
  notFound: (...args: unknown[]) => {
    mockNotFound(...args);
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const mockCreateServerSupabaseClient = vi.fn();
vi.mock("@/core/db/supabase/server", () => ({
  createServerSupabaseClient: (...args: unknown[]) => mockCreateServerSupabaseClient(...args),
}));

const mockGetWorkForUser = vi.fn();
const mockGetEpisodeForWorkForUser = vi.fn();
const mockListEpisodeSummariesForWorkForUser = vi.fn();
vi.mock("@/features/works/services/works-service", () => ({
  getWorkForUser: (...args: unknown[]) => mockGetWorkForUser(...args),
  getEpisodeForWorkForUser: (...args: unknown[]) => mockGetEpisodeForWorkForUser(...args),
  listEpisodeSummariesForWorkForUser: (...args: unknown[]) =>
    mockListEpisodeSummariesForWorkForUser(...args),
}));

vi.mock("@/features/editor/ui/components/editor-page-content", () => ({
  EditorPageContent: ({
    work,
    episode,
  }: {
    work: { title: string };
    episode: { episodeNumber: number };
  }) => (
    <div data-testid="editor-page-content" data-work-title={work.title} data-episode-number={episode.episodeNumber} />
  ),
}));

import EditorPage from "../../../../../../app/(auth-editor)/editor/[workId]/[episodeId]/page";

// RFC4122-compliant v4 UUIDs (Zod 4.x enforces version/variant bits)
const VALID_WORK_ID = "a0000000-0000-4000-a000-000000000001";
const VALID_EPISODE_ID = "b0000000-0000-4000-b000-000000000001";

const MOCK_USER = { id: "user-1", email: "test@example.com" };
const MOCK_SUPABASE = { from: vi.fn() };

const MOCK_WORK = {
  id: VALID_WORK_ID,
  userId: "user-1",
  title: "테스트 작품",
  genre: "판타지",
  platform: null,
  status: "active" as const,
  settings: {},
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
};

const MOCK_EPISODE = {
  id: VALID_EPISODE_ID,
  workId: VALID_WORK_ID,
  episodeNumber: 1,
  episodeType: "main" as const,
  title: "1화",
  contentJson: null,
  contentText: null,
  charCount: 0,
  charCountWithSpaces: 0,
  status: "draft" as const,
  writingTimeSeconds: 0,
  version: 1,
  lastSnapshotAt: null,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
};

describe("EditorPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAuth.mockResolvedValue(MOCK_USER);
    mockCreateServerSupabaseClient.mockResolvedValue(MOCK_SUPABASE);
  });

  it("calls notFound for invalid workId", async () => {
    await expect(
      EditorPage({ params: Promise.resolve({ workId: "not-a-uuid", episodeId: VALID_EPISODE_ID }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mockNotFound).toHaveBeenCalled();
  });

  it("calls notFound for invalid episodeId", async () => {
    await expect(
      EditorPage({ params: Promise.resolve({ workId: VALID_WORK_ID, episodeId: "bad" }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mockNotFound).toHaveBeenCalled();
  });

  it("calls notFound when work is not found", async () => {
    mockGetWorkForUser.mockResolvedValue({ success: false, error: { code: "NOT_FOUND" } });
    mockGetEpisodeForWorkForUser.mockResolvedValue({ success: true, data: { episode: MOCK_EPISODE } });
    mockListEpisodeSummariesForWorkForUser.mockResolvedValue({
      success: true,
      data: { episodes: [MOCK_EPISODE] },
    });

    await expect(
      EditorPage({ params: Promise.resolve({ workId: VALID_WORK_ID, episodeId: VALID_EPISODE_ID }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mockNotFound).toHaveBeenCalled();
  });

  it("renders EditorPageContent on success", async () => {
    mockGetWorkForUser.mockResolvedValue({ success: true, data: { work: MOCK_WORK } });
    mockGetEpisodeForWorkForUser.mockResolvedValue({ success: true, data: { episode: MOCK_EPISODE } });
    mockListEpisodeSummariesForWorkForUser.mockResolvedValue({
      success: true,
      data: { episodes: [MOCK_EPISODE] },
    });

    const pageElement = await EditorPage({
      params: Promise.resolve({ workId: VALID_WORK_ID, episodeId: VALID_EPISODE_ID }),
    });
    render(pageElement);

    expect(screen.getByTestId("editor-page-content")).toBeInTheDocument();
    expect(screen.getByTestId("editor-page-content")).toHaveAttribute("data-work-title", "테스트 작품");
    expect(screen.getByTestId("editor-page-content")).toHaveAttribute("data-episode-number", "1");
  });
});
