import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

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

vi.mock("@/features/editor/ui/hooks/use-editor-api", () => ({
  useEditorApi: () => ({
    autosave: vi.fn().mockResolvedValue({ success: true, data: { savedAt: new Date().toISOString(), version: 2 } }),
    createSnapshot: vi.fn().mockResolvedValue({ success: true }),
    listVersions: vi.fn().mockResolvedValue({ success: true, data: { versions: [] } }),
    rollback: vi.fn().mockResolvedValue({ success: true }),
    fetchFreshEpisode: vi.fn().mockResolvedValue({ success: true, data: { version: 1, contentJson: null, contentText: null, title: null } }),
  }),
}));

vi.mock("@/features/editor/ui/hooks/use-autosave", () => ({
  useAutosave: () => ({
    saveState: "idle" as const,
    lastSavedAt: null,
    currentVersion: 1,
    triggerManualSave: vi.fn().mockResolvedValue(true),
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
