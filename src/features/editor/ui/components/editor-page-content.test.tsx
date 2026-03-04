import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { EpisodeSummary } from "@/core/types/episode";
import {
  updateEpisodeAction,
  updateEpisodeStatusAction,
  reorderEpisodesAction,
} from "@/features/editor/actions";

// Mock Tiptap to avoid jsdom contentEditable issues
vi.mock("@tiptap/react", () => ({
  useEditor: () => null,
  EditorContent: () => <div data-testid="editor-content" />,
}));

vi.mock("@/core/ui/toast", () => ({
  ToastProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useToast: () => ({ addToast: vi.fn() }),
}));

vi.mock("@/features/works/actions", () => ({
  updateEpisodeStatusAction: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock("@/features/editor/actions", () => ({
  createEpisodeAction: vi.fn().mockResolvedValue({ success: false }),
  deleteEpisodeAction: vi.fn().mockResolvedValue({ success: false }),
  reorderEpisodesAction: vi.fn().mockResolvedValue({ success: false }),
  updateEpisodeAction: vi.fn().mockResolvedValue({ success: true }),
  updateEpisodeStatusAction: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock("@/features/editor/ui/hooks/use-editor-api", () => ({
  useEditorApi: () => ({
    autosave: vi.fn().mockResolvedValue({ success: true, data: { savedAt: new Date().toISOString(), version: 2 } }),
    createSnapshot: vi.fn().mockResolvedValue({ success: true }),
    listVersions: vi.fn().mockResolvedValue({ success: true, data: { versions: [] } }),
    rollback: vi.fn().mockResolvedValue({ success: true }),
    fetchFreshEpisode: vi.fn().mockResolvedValue({ success: true, data: { version: 1, contentJson: null, contentText: null, title: null } }),
    fetchFullEpisode: vi.fn().mockResolvedValue({ success: true, data: { version: 1, contentJson: null, contentText: null, title: null, id: "ep-2", workId: "w-1", episodeNumber: 2, episodeType: "main", charCount: 0, charCountWithSpaces: 0, status: "draft", writingTimeSeconds: 0, lastSnapshotAt: null, createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z" } }),
  }),
}));

vi.mock("@/features/editor/ui/hooks/use-autosave", () => ({
  useAutosave: () => ({
    saveState: "idle" as const,
    lastSavedAt: null,
    currentVersion: 1,
    triggerManualSave: vi.fn().mockResolvedValue(true),
    triggerSaveOnly: vi.fn().mockResolvedValue(true),
    retrySave: vi.fn(),
    resetVersion: vi.fn(),
  }),
}));

vi.mock("@/features/editor/ui/hooks/use-writing-timer", () => ({
  useWritingTimer: () => ({
    elapsedSeconds: 0,
    isRunning: true,
    toggle: vi.fn(),
    consumeDelta: () => 0,
    reset: vi.fn(),
  }),
}));

vi.mock("@/features/editor/ui/hooks/use-local-backup", () => ({
  useLocalBackup: () => ({
    hasBackup: false,
    backupEntry: null,
    restoreBackup: () => null,
    clearBackup: vi.fn(),
  }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

const mockHandleProps = {
  onMouseDown: vi.fn(),
  onKeyDown: vi.fn(),
  role: "separator" as const,
  "aria-orientation": "vertical" as const,
  "aria-valuenow": 210,
  "aria-valuemin": 180,
  "aria-valuemax": 360,
  tabIndex: 0,
};

vi.mock("@/core/hooks/use-resizable", () => ({
  useResizable: () => ({
    width: 210,
    isDragging: false,
    handleProps: mockHandleProps,
    setWidth: vi.fn(),
  }),
}));

import { EditorPageContent } from "./editor-page-content";

const MOCK_WORK = {
  id: "a0000000-0000-4000-a000-000000000001",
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
  id: "b0000000-0000-4000-b000-000000000001",
  workId: MOCK_WORK.id,
  episodeNumber: 1,
  episodeType: "main" as const,
  title: "첫 번째 화",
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

describe("EditorPageContent", () => {
  it("renders title bar with episode number and title", () => {
    render(
      <EditorPageContent
        work={MOCK_WORK}
        episode={MOCK_EPISODE}
        episodes={[MOCK_EPISODE]}
      />,
    );
    expect(screen.getAllByText("1화").length).toBeGreaterThan(0);
    expect(screen.getAllByText("첫 번째 화").length).toBeGreaterThan(0);
  });

  it("renders the Tiptap editor area", () => {
    render(
      <EditorPageContent
        work={MOCK_WORK}
        episode={MOCK_EPISODE}
        episodes={[MOCK_EPISODE]}
      />,
    );
    expect(screen.getByTestId("editor-content")).toBeInTheDocument();
  });

  it("renders the footer", () => {
    render(
      <EditorPageContent
        work={MOCK_WORK}
        episode={MOCK_EPISODE}
        episodes={[MOCK_EPISODE]}
      />,
    );
    expect(screen.getByTestId("editor-footer")).toBeInTheDocument();
  });

  it("renders toolbar formatting buttons", () => {
    render(
      <EditorPageContent
        work={MOCK_WORK}
        episode={MOCK_EPISODE}
        episodes={[MOCK_EPISODE]}
      />,
    );
    expect(screen.getByLabelText("볼드")).toBeInTheDocument();
    expect(screen.getByLabelText("이탤릭")).toBeInTheDocument();
  });

  it("renders sidebar tabs", async () => {
    render(
      <EditorPageContent
        work={MOCK_WORK}
        episode={MOCK_EPISODE}
        episodes={[MOCK_EPISODE]}
      />,
    );
    expect(await screen.findByText("코덱스")).toBeInTheDocument();
  });

  it("renders resize handles for sidebars", () => {
    render(
      <EditorPageContent
        work={MOCK_WORK}
        episode={MOCK_EPISODE}
        episodes={[MOCK_EPISODE]}
      />,
    );
    const handles = screen.getAllByRole("separator");
    expect(handles.length).toBe(2);
    expect(handles[0]).toHaveAttribute("aria-orientation", "vertical");
  });

  it("toggles focus mode and hides toolbar", async () => {
    const user = userEvent.setup();
    render(
      <EditorPageContent
        work={MOCK_WORK}
        episode={MOCK_EPISODE}
        episodes={[MOCK_EPISODE]}
      />,
    );

    // Toolbar visible initially
    expect(screen.getByLabelText("볼드")).toBeInTheDocument();

    // Click focus mode button
    const focusButton = screen.getByLabelText("집중 모드");
    await user.click(focusButton);

    // Toolbar should be hidden in focus mode
    expect(screen.queryByLabelText("볼드")).not.toBeInTheDocument();
  });
});

/**
 * Confirmed state regression tests.
 *
 * These verify that successful title/status/rename mutations commit to the
 * confirmed snapshot so a later failure does NOT roll back prior changes.
 *
 * Strategy: mock EditorPagePresentation to capture the `sidebarEpisodes` prop
 * after each handler call. We invoke handlers via the captured `actions` prop
 * and inspect resulting sidebar state through re-renders.
 */
describe("EditorPageContent — confirmed state commits", () => {
  const EPISODE_A: EpisodeSummary = {
    id: "b0000000-0000-4000-b000-000000000001",
    workId: MOCK_WORK.id,
    episodeNumber: 1,
    episodeType: "main",
    title: "1화 제목",
    charCount: 100,
    charCountWithSpaces: 120,
    status: "draft",
    writingTimeSeconds: 0,
    version: 1,
    lastSnapshotAt: null,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  };

  const EPISODE_B: EpisodeSummary = {
    id: "b0000000-0000-4000-b000-000000000002",
    workId: MOCK_WORK.id,
    episodeNumber: 2,
    episodeType: "main",
    title: "2화 제목",
    charCount: 200,
    charCountWithSpaces: 230,
    status: "draft",
    writingTimeSeconds: 0,
    version: 1,
    lastSnapshotAt: null,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  };

  const FULL_EPISODE = {
    ...MOCK_EPISODE,
    id: EPISODE_A.id,
    title: EPISODE_A.title,
  };

  beforeEach(() => {
    vi.mocked(updateEpisodeAction).mockReset();
    vi.mocked(updateEpisodeStatusAction).mockReset();
    vi.mocked(reorderEpisodesAction).mockReset();
  });

  it("title change success commits snapshot — later reorder failure preserves title", async () => {
    // Title change succeeds
    vi.mocked(updateEpisodeAction).mockResolvedValueOnce({ success: true } as never);
    // Reorder fails after
    vi.mocked(reorderEpisodesAction).mockResolvedValueOnce({
      success: false,
      error: { code: "UNKNOWN", message: "fail" },
    } as never);

    // We need to capture the handlers from EditorPagePresentation.
    // Use a spy module approach: mock the presentation to expose actions.
    let capturedActions: Record<string, (...args: never[]) => unknown> = {};
    let capturedSidebarEpisodes: EpisodeSummary[] = [];

    const PresentationModule = await import("./editor-page-presentation");
    const OriginalPresentation = PresentationModule.EditorPagePresentation;
    const spy = vi.spyOn(PresentationModule, "EditorPagePresentation");
    spy.mockImplementation((props: Parameters<typeof OriginalPresentation>[0]) => {
      capturedActions = props.actions as unknown as Record<string, (...args: never[]) => unknown>;
      capturedSidebarEpisodes = props.sidebarEpisodes;
      return OriginalPresentation(props);
    });

    render(
      <EditorPageContent
        work={MOCK_WORK}
        episode={FULL_EPISODE}
        episodes={[EPISODE_A, EPISODE_B]}
      />,
    );

    // 1. Rename title → should commit snapshot
    await capturedActions.onTitleChange("새 제목" as never);
    await waitFor(() => {
      expect(capturedSidebarEpisodes[0].title).toBe("새 제목");
    });

    // 2. Reorder fails → should rollback to confirmed ref (which includes the title change)
    await capturedActions.onReorderEpisodes([EPISODE_B.id, EPISODE_A.id] as never);
    await waitFor(() => {
      // After reorder failure, sidebar should rollback to confirmed state
      // which has the new title from step 1 (not the original title)
      const ep = capturedSidebarEpisodes.find((e) => e.id === EPISODE_A.id);
      expect(ep?.title).toBe("새 제목");
    });

    spy.mockRestore();
  });

  it("status change success commits snapshot — later rename failure preserves status", async () => {
    // Status change succeeds
    vi.mocked(updateEpisodeStatusAction).mockResolvedValueOnce({ success: true } as never);
    // Rename fails after
    vi.mocked(updateEpisodeAction).mockResolvedValueOnce({
      success: false,
      error: { code: "UNKNOWN", message: "fail" },
    } as never);

    let capturedActions: Record<string, (...args: never[]) => unknown> = {};
    let capturedSidebarEpisodes: EpisodeSummary[] = [];

    const PresentationModule = await import("./editor-page-presentation");
    const OriginalPresentation = PresentationModule.EditorPagePresentation;
    const spy = vi.spyOn(PresentationModule, "EditorPagePresentation");
    spy.mockImplementation((props: Parameters<typeof OriginalPresentation>[0]) => {
      capturedActions = props.actions as unknown as Record<string, (...args: never[]) => unknown>;
      capturedSidebarEpisodes = props.sidebarEpisodes;
      return OriginalPresentation(props);
    });

    render(
      <EditorPageContent
        work={MOCK_WORK}
        episode={FULL_EPISODE}
        episodes={[EPISODE_A, EPISODE_B]}
      />,
    );

    // 1. Change status → should commit snapshot
    await capturedActions.onStatusChange("reviewing" as never);
    await waitFor(() => {
      expect(capturedSidebarEpisodes[0].status).toBe("reviewing");
    });

    // 2. Rename fails → rollback to confirmed ref (which has "reviewing" status)
    await capturedActions.onRenameEpisode(EPISODE_B.id as never, "실패할 제목" as never);
    await waitFor(() => {
      const ep = capturedSidebarEpisodes.find((e) => e.id === EPISODE_A.id);
      expect(ep?.status).toBe("reviewing");
    });

    spy.mockRestore();
  });

  it("sidebar rename success commits confirmed state", async () => {
    vi.mocked(updateEpisodeAction).mockResolvedValueOnce({ success: true } as never);

    let capturedActions: Record<string, (...args: never[]) => unknown> = {};
    let capturedSidebarEpisodes: EpisodeSummary[] = [];

    const PresentationModule = await import("./editor-page-presentation");
    const OriginalPresentation = PresentationModule.EditorPagePresentation;
    const spy = vi.spyOn(PresentationModule, "EditorPagePresentation");
    spy.mockImplementation((props: Parameters<typeof OriginalPresentation>[0]) => {
      capturedActions = props.actions as unknown as Record<string, (...args: never[]) => unknown>;
      capturedSidebarEpisodes = props.sidebarEpisodes;
      return OriginalPresentation(props);
    });

    render(
      <EditorPageContent
        work={MOCK_WORK}
        episode={FULL_EPISODE}
        episodes={[EPISODE_A, EPISODE_B]}
      />,
    );

    // Rename episode B via sidebar
    await capturedActions.onRenameEpisode(EPISODE_B.id as never, "새로운 2화" as never);
    await waitFor(() => {
      const ep = capturedSidebarEpisodes.find((e) => e.id === EPISODE_B.id);
      expect(ep?.title).toBe("새로운 2화");
    });

    // Now a subsequent failure should rollback to this state (not initial)
    vi.mocked(updateEpisodeAction).mockResolvedValueOnce({
      success: false,
      error: { code: "UNKNOWN", message: "fail" },
    } as never);

    await capturedActions.onRenameEpisode(EPISODE_A.id as never, "실패할 제목" as never);
    await waitFor(() => {
      // Episode B's rename should be preserved in the rollback
      const epB = capturedSidebarEpisodes.find((e) => e.id === EPISODE_B.id);
      expect(epB?.title).toBe("새로운 2화");
    });

    spy.mockRestore();
  });
});
