"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Editor } from "@tiptap/react";
import type { JSONContent } from "@tiptap/react";
import type { Episode, EpisodeStatus } from "@/core/types/episode";
import type { Work } from "@/core/types/work";
import type { EditorDocumentSettings } from "@/features/editor/types";
import {
  EDITOR_FONTS,
  DEFAULT_DOCUMENT_SETTINGS,
  DEFAULT_CHAR_TARGET,
} from "@/features/editor/types";
import type { VersionMetadata } from "@/features/editor/types";
import { computeEditorCharCounts } from "@/core/utils/text-metrics";
import { useToast } from "@/core/ui/toast";
import { logger } from "@/core/utils/logger";
import {
  createEpisodeAction,
  deleteEpisodeAction,
  reorderEpisodesAction,
  updateEpisodeAction,
  updateEpisodeStatusAction,
} from "@/features/works/actions";
import { useResizable } from "@/core/hooks/use-resizable";
import { TiptapEditor } from "./tiptap-editor";
import { EditorTitleBar } from "./editor-title-bar";
import { EditorToolbar } from "./editor-toolbar";
import { EditorFooter } from "./editor-footer";
import { EpisodeSidebar } from "./episode-sidebar";
import { AssistantSidebar } from "./assistant-sidebar";
import { ResizeHandle } from "./resize-handle";
import { useEditorApi } from "../hooks/use-editor-api";
import { useAutosave } from "../hooks/use-autosave";
import { useWritingTimer } from "../hooks/use-writing-timer";
import { usePomodoro } from "../hooks/use-pomodoro";
import { useLocalBackup } from "../hooks/use-local-backup";

interface EditorPageContentProps {
  work: Work;
  episode: Episode;
  episodes: Episode[];
}

function updateCharCounts(editor: Editor) {
  const plainText = editor.getText();
  return computeEditorCharCounts(plainText);
}

/** Apply stored preferences from localStorage — extracted to avoid lint false positive. */
function applyStoredPrefs(
  prefs: Record<string, unknown>,
  setFont: (id: string) => void,
  setSize: (size: number) => void,
  setSettings: (fn: (prev: EditorDocumentSettings) => EditorDocumentSettings) => void,
) {
  if (typeof prefs.fontId === "string") setFont(prefs.fontId);
  if (typeof prefs.fontSize === "number" && prefs.fontSize > 0) setSize(prefs.fontSize);
  if (prefs.documentSettings && typeof prefs.documentSettings === "object") {
    setSettings((prev) => ({ ...prev, ...(prefs.documentSettings as Partial<EditorDocumentSettings>) }));
  }
}

export function EditorPageContent({
  work,
  episode,
  episodes,
}: EditorPageContentProps) {
  const router = useRouter();
  const { addToast } = useToast();
  const editorRef = useRef<Editor | null>(null);
  const [editorInstance, setEditorInstance] = useState<Editor | null>(null);

  // Panel visibility state
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [rightTab, setRightTab] = useState<
    "codex" | "contradiction" | "foreshadow"
  >("codex");
  const [focusMode, setFocusMode] = useState(false);

  // Resizable panels
  const leftResize = useResizable({
    defaultWidth: 262,
    minWidth: 225,
    maxWidth: 450,
    direction: "left",
    enabled: leftOpen && !focusMode,
  });
  const rightResize = useResizable({
    defaultWidth: 362,
    minWidth: 300,
    maxWidth: 525,
    direction: "right",
    enabled: rightOpen && !focusMode,
  });

  // Formatting state (persisted in localStorage)
  const [fontId, setFontId] = useState("noto-sans");
  const [fontSize, setFontSize] = useState(16);
  const [documentSettings, setDocumentSettings] = useState<EditorDocumentSettings>(
    DEFAULT_DOCUMENT_SETTINGS,
  );

  // Load saved formatting preferences after hydration
  useEffect(() => {
    const raw = localStorage.getItem("revis:editorPrefs");
    if (!raw) return;
    try {
      const prefs = JSON.parse(raw) as Record<string, unknown>;
      applyStoredPrefs(prefs, setFontId, setFontSize, setDocumentSettings);
    } catch {
      // Corrupted data — ignore
    }
  }, []);

  const persistPrefs = useCallback(
    (nextFontId: string, nextFontSize: number, nextSettings: EditorDocumentSettings) => {
      localStorage.setItem(
        "revis:editorPrefs",
        JSON.stringify({ fontId: nextFontId, fontSize: nextFontSize, documentSettings: nextSettings }),
      );
    },
    [],
  );

  const handleFontChange = useCallback(
    (id: string) => {
      setFontId(id);
      persistPrefs(id, fontSize, documentSettings);
    },
    [fontSize, documentSettings, persistPrefs],
  );

  const handleFontSizeChange = useCallback(
    (size: number) => {
      setFontSize(size);
      persistPrefs(fontId, size, documentSettings);
    },
    [fontId, documentSettings, persistPrefs],
  );

  const handleDocumentSettingsChange = useCallback(
    (settings: EditorDocumentSettings) => {
      setDocumentSettings(settings);
      persistPrefs(fontId, fontSize, settings);
    },
    [fontId, fontSize, persistPrefs],
  );

  // Episode title (local editable state) + sidebar episodes list
  const [episodeTitle, setEpisodeTitle] = useState(episode.title);
  const [sidebarEpisodes, setSidebarEpisodes] = useState(episodes);
  const reorderInFlightRef = useRef(false);
  const lastConfirmedEpisodesRef = useRef(episodes);
  const [currentStatus, setCurrentStatus] = useState<EpisodeStatus>(episode.status);

  // Version history
  const [versions, setVersions] = useState<VersionMetadata[]>([]);

  // Target character count (persisted in localStorage)
  const [targetChars, setTargetChars] = useState(DEFAULT_CHAR_TARGET);
  // Load saved target after hydration to avoid SSR mismatch
  useEffect(() => {
    const stored = localStorage.getItem("revis:charTarget");
    if (!stored) return;
    const parsed = parseInt(stored, 10);
    if (!Number.isNaN(parsed) && parsed > 0) {
      setTargetChars(parsed);
    }
  }, []);
  const handleTargetChange = useCallback((target: number) => {
    setTargetChars(target);
    localStorage.setItem("revis:charTarget", String(target));
  }, []);

  // Character counts — computed from editor text
  const [charCounts, setCharCounts] = useState({
    charCount: episode.charCount,
    charCountWithSpaces: episode.charCountWithSpaces,
    paragraphCount: 0,
  });

  // Remove unused state - editorInstance tracks readiness

  const currentFont =
    EDITOR_FONTS.find((f) => f.id === fontId) ?? EDITOR_FONTS[0];

  // --- Hooks ---
  const editorApi = useEditorApi(work.id, episode.id);

  const writingTimer = useWritingTimer({
    initialSeconds: episode.writingTimeSeconds,
  });

  // Pomodoro timer
  const pomodoro = usePomodoro();

  // Phase transition notification tooltip
  const [phaseNotification, setPhaseNotification] = useState<{
    phase: typeof pomodoro.phase;
    minutes: number;
  } | null>(null);

  const prevPhaseRef = useRef(pomodoro.phase);
  const prevRunningRef = useRef(pomodoro.isRunning);
  // Tracks whether a notification was already shown for the current phase
  const notifiedPhaseRef = useRef<string | null>(null);

  useEffect(() => {
    const phaseChanged = prevPhaseRef.current !== pomodoro.phase;
    const justStarted = pomodoro.isRunning && !prevRunningRef.current;

    const minutesMap = {
      work: pomodoro.settings.workMinutes,
      short_break: pomodoro.settings.shortBreakMinutes,
      long_break: pomodoro.settings.longBreakMinutes,
    } as const;

    if (phaseChanged) {
      // Phase auto-transition or skip → always notify
      setPhaseNotification({
        phase: pomodoro.phase,
        minutes: minutesMap[pomodoro.phase],
      });
      notifiedPhaseRef.current = pomodoro.phase;
      prevPhaseRef.current = pomodoro.phase;
    } else if (justStarted && notifiedPhaseRef.current !== pomodoro.phase) {
      // First start of a phase (e.g., initial play after page load)
      setPhaseNotification({
        phase: pomodoro.phase,
        minutes: minutesMap[pomodoro.phase],
      });
      notifiedPhaseRef.current = pomodoro.phase;
    }

    prevRunningRef.current = pomodoro.isRunning;
  }, [pomodoro.phase, pomodoro.isRunning, pomodoro.settings]);

  // Auto-dismiss notification after 3 seconds
  useEffect(() => {
    if (!phaseNotification) return;
    const timer = setTimeout(() => setPhaseNotification(null), 3000);
    return () => clearTimeout(timer);
  }, [phaseNotification]);

  const handleDismissNotification = useCallback(() => {
    setPhaseNotification(null);
  }, []);

  // Refs for callbacks to avoid temporal dead zone and stale closure issues
  const clearBackupRef = useRef<() => void>(() => {});
  const addToastRef = useRef(addToast);
  useEffect(() => {
    addToastRef.current = addToast;
  }, [addToast]);

  const onSaveSuccess = useCallback((savedAt: string) => {
    clearBackupRef.current();
    addToastRef.current(
      `저장 완료 (${new Date(savedAt).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })})`,
    );
  }, []);

  const onSaveError = useCallback((code: string) => {
    if (code === "CONCURRENT_UPDATE") {
      addToastRef.current("다른 탭에서 수정된 내용이 있습니다. 새로고침해주세요.", "error");
    } else {
      addToastRef.current("저장에 실패했습니다. 재시도해주세요.", "error");
    }
  }, []);

  const autosave = useAutosave({
    editor: editorInstance,
    workId: work.id,
    episodeId: episode.id,
    initialVersion: episode.version,
    autosaveFn: editorApi.autosave,
    autosaveEndpoint: `/api/works/${work.id}/episodes/${episode.id}`,
    createSnapshotFn: editorApi.createSnapshot,
    consumeTimerDelta: writingTimer.consumeDelta,
    onSaveSuccess,
    onSaveError,
  });

  // Local backup requires a stable getContent callback
  const getContentForBackup = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return null;
    return {
      contentJson: editor.getJSON(),
      contentText: editor.getText(),
    };
  }, []);

  const localBackupControls = useLocalBackup({
    episodeId: episode.id,
    enabled: autosave.saveState !== "idle",
    getContent: getContentForBackup,
    currentVersion: autosave.currentVersion,
  });

  // Wire the backup ref after useLocalBackup is initialized
  useEffect(() => {
    clearBackupRef.current = localBackupControls.clearBackup;
  }, [localBackupControls.clearBackup]);

  // --- Editor callbacks ---
  const handleEditorUpdate = useCallback((editor: Editor) => {
    setCharCounts(updateCharCounts(editor));
  }, []);

  const handleEditorReady = useCallback((editor: Editor) => {
    editorRef.current = editor;
    setEditorInstance(editor);
    setCharCounts(updateCharCounts(editor));
  }, []);

  // --- Title bar callbacks ---
  const handleTitleChange = useCallback(
    async (newTitle: string) => {
      const title = newTitle || null;
      setEpisodeTitle(title);

      // Update sidebar immediately
      setSidebarEpisodes((prev) =>
        prev.map((ep) =>
          ep.id === episode.id ? { ...ep, title } : ep,
        ),
      );

      // Persist to server
      const titleResult = await updateEpisodeAction({
        workId: work.id,
        episodeId: episode.id,
        title: newTitle,
      });
      if (!titleResult.success) {
        addToast("제목 변경에 실패했습니다.", "error");
        setEpisodeTitle(episode.title);
        setSidebarEpisodes(episodes);
      }
    },
    [work.id, episode.id, episode.title, episodes, addToast],
  );

  const handleStatusChange = useCallback(
    async (newStatus: EpisodeStatus) => {
      setCurrentStatus(newStatus);
      setSidebarEpisodes((prev) =>
        prev.map((ep) =>
          ep.id === episode.id ? { ...ep, status: newStatus } : ep,
        ),
      );

      const statusResult = await updateEpisodeStatusAction({
        workId: work.id,
        episodeId: episode.id,
        status: newStatus,
      });
      if (!statusResult.success) {
        addToast("상태 변경에 실패했습니다.", "error");
        setCurrentStatus(episode.status);
        setSidebarEpisodes(episodes);
      }
    },
    [work.id, episode.id, episode.status, episodes, addToast],
  );

  const [versionsLoading, setVersionsLoading] = useState(false);

  const handleLoadVersions = useCallback(async () => {
    // Show spinner only on first load; subsequent opens show stale data instantly
    if (versions.length === 0) setVersionsLoading(true);
    const versionsResult = await editorApi.listVersions();
    if (versionsResult.success) {
      setVersions(versionsResult.data.versions);
    }
    setVersionsLoading(false);
  }, [editorApi, versions.length]);

  const handleRollback = useCallback(
    async (targetVersionNo: number) => {
      const rollbackResult = await editorApi.rollback(targetVersionNo);
      if (!rollbackResult.success) {
        addToast("버전 복원에 실패했습니다.", "error");
        return;
      }

      // In-place update instead of full page reload
      const freshResult = await editorApi.fetchFreshEpisode();
      if (!freshResult.success) {
        addToast("복원된 내용을 불러오지 못했습니다. 새로고침해주세요.", "error");
        return;
      }

      const fresh = freshResult.data;
      editorRef.current?.commands.setContent(
        fresh.contentJson as Parameters<typeof editorRef.current.commands.setContent>[0],
      );
      autosave.resetVersion(fresh.version);
      setCharCounts(computeEditorCharCounts(fresh.contentText ?? ""));
      if (fresh.title !== episodeTitle) {
        setEpisodeTitle(fresh.title);
      }

      addToast(`버전 ${targetVersionNo}으로 복원되었습니다.`);
    },
    [editorApi, autosave, episodeTitle, addToast],
  );

  // --- Focus mode ---
  const handleToggleFocusMode = useCallback(() => {
    setFocusMode((prev) => !prev);
  }, []);

  // Stable panel toggle callbacks
  const handleToggleLeftPanel = useCallback(() => {
    setLeftOpen((prev) => !prev);
  }, []);

  const handleToggleRightPanel = useCallback(() => {
    setRightOpen((prev) => !prev);
  }, []);

  // --- Keyboard shortcuts ---
  const { triggerManualSave, saveState } = autosave;
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const isMod = event.metaKey || event.ctrlKey;

      if (isMod && event.key === "s") {
        event.preventDefault();
        triggerManualSave();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [triggerManualSave]);

  // --- Stale data guard: in-place update if version drifted (browser back/forward cache) ---
  useEffect(() => {
    let cancelled = false;
    editorApi.fetchFreshEpisode().then((freshResult) => {
      if (cancelled) return;
      if (!freshResult.success) return;

      const fresh = freshResult.data;
      if (fresh.version === episode.version) return;

      // Update editor content in-place — no reload needed
      editorRef.current?.commands.setContent(
        fresh.contentJson as Parameters<typeof editorRef.current.commands.setContent>[0],
      );
      autosave.resetVersion(fresh.version);
      setCharCounts(
        computeEditorCharCounts(fresh.contentText ?? ""),
      );
      if (fresh.title !== episodeTitle) {
        setEpisodeTitle(fresh.title);
      }
    });
    return () => {
      cancelled = true;
    };
    // Only run on mount / episode change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [episode.id]);

  // --- Warn before leaving with unsaved changes ---
  useEffect(() => {
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      if (saveState === "dirty" || saveState === "saving") {
        event.preventDefault();
      }
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [saveState]);

  // --- Unsaved changes navigation guard ---
  const [showLeaveDialog, setShowLeaveDialog] = useState(false);

  const handleNavigateBack = useCallback(() => {
    if (saveState === "dirty" || saveState === "saving") {
      setShowLeaveDialog(true);
    } else {
      router.push(`/works/${work.id}`);
    }
  }, [saveState, router, work.id]);

  const handleSaveAndLeave = useCallback(async () => {
    triggerManualSave();
    setShowLeaveDialog(false);
    // Give the save a moment to complete, then navigate
    setTimeout(() => {
      router.push(`/works/${work.id}`);
    }, 300);
  }, [triggerManualSave, router, work.id]);

  const handleLeaveWithoutSaving = useCallback(() => {
    setShowLeaveDialog(false);
    router.push(`/works/${work.id}`);
  }, [router, work.id]);

  // --- Episode switch: save + navigate ---
  const handleEpisodeClick = useCallback(
    (episodeId: string) => {
      if (episodeId === episode.id) return;

      if (saveState === "dirty" || saveState === "saving") {
        triggerManualSave();
        // Navigate after brief save window
        setTimeout(() => {
          router.push(`/editor/${work.id}/${episodeId}`);
        }, 300);
      } else {
        router.push(`/editor/${work.id}/${episodeId}`);
      }
    },
    [episode.id, saveState, triggerManualSave, router, work.id],
  );

  // --- Export TXT ---
  const handleExportTxt = useCallback(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const plainText = editor.getText();
    const blob = new Blob([plainText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${episode.episodeNumber}화_${episodeTitle ?? "untitled"}.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
    addToast("텍스트 파일을 다운로드했습니다.");
  }, [episode.episodeNumber, episodeTitle, addToast]);

  // --- Create new episode ---
  const [creatingEpisode, setCreatingEpisode] = useState(false);

  const handleCreateEpisode = useCallback(async () => {
    if (creatingEpisode) return;
    setCreatingEpisode(true);

    const maxEpisodeNumber =
      sidebarEpisodes.length > 0
        ? Math.max(...sidebarEpisodes.map((ep) => ep.episodeNumber))
        : 0;

    const actionResult = await createEpisodeAction({
      workId: work.id,
      episodeNumber: maxEpisodeNumber + 1,
      episodeType: "main",
    });

    if (actionResult.success) {
      const newEpisode = actionResult.data.episode;
      router.push(`/editor/${work.id}/${newEpisode.id}`);
    } else {
      addToast("회차 생성에 실패했습니다.", "error");
      setCreatingEpisode(false);
    }
  }, [work.id, sidebarEpisodes, creatingEpisode, router, addToast]);

  // --- Rename episode from sidebar ---
  const handleRenameEpisode = useCallback(
    async (episodeId: string, title: string) => {
      setSidebarEpisodes((prev) =>
        prev.map((ep) => (ep.id === episodeId ? { ...ep, title } : ep)),
      );
      if (episodeId === episode.id) {
        setEpisodeTitle(title);
      }
      const renameResult = await updateEpisodeAction({
        workId: work.id,
        episodeId,
        title,
      });
      if (!renameResult.success) {
        addToast("제목 변경에 실패했습니다.", "error");
        setSidebarEpisodes(episodes);
        if (episodeId === episode.id) setEpisodeTitle(episode.title);
      }
    },
    [work.id, episode.id, episode.title, episodes, addToast],
  );

  // --- Delete episode from sidebar ---
  const handleDeleteEpisode = useCallback(
    async (episodeId: string) => {
      const rollbackSnapshot = [...sidebarEpisodes];

      // Optimistic: remove immediately and renumber
      const remaining = sidebarEpisodes
        .filter((ep) => ep.id !== episodeId)
        .sort((a, b) => a.episodeNumber - b.episodeNumber)
        .map((ep, idx) => ({ ...ep, episodeNumber: idx + 1 }));

      setSidebarEpisodes(remaining);
      addToast("회차가 삭제되었습니다.");

      if (episodeId === episode.id) {
        router.push(`/works/${work.id}`);
      }

      // Server: delete then renumber
      const deleteResult = await deleteEpisodeAction({
        workId: work.id,
        episodeId,
      });
      if (!deleteResult.success) {
        addToast("회차 삭제에 실패했습니다.", "error");
        setSidebarEpisodes(rollbackSnapshot);
        return;
      }

      const reorderResult = await reorderEpisodesAction({
        workId: work.id,
        episodeIds: remaining.map((ep) => ep.id),
      });

      if (reorderResult.success) {
        setSidebarEpisodes(reorderResult.data.episodes);
      }
    },
    [work.id, episode.id, sidebarEpisodes, router, addToast],
  );

  // --- Reorder episodes from sidebar drag & drop ---
  const handleReorderEpisodes = useCallback(
    async (orderedIds: string[]) => {
      if (reorderInFlightRef.current) return;
      reorderInFlightRef.current = true;
      const rollbackSnapshot = [...lastConfirmedEpisodesRef.current];

      // Optimistic: assign new episodeNumbers synchronously so DnD
      // transforms reset on the already-reordered list (no snap-back)
      setSidebarEpisodes((prev) => {
        const episodeMap = new Map(prev.map((ep) => [ep.id, ep]));
        return orderedIds
          .map((id, idx) => {
            const ep = episodeMap.get(id);
            if (!ep) return null;
            return { ...ep, episodeNumber: idx + 1 };
          })
          .filter((ep): ep is Episode => ep !== null);
      });

      try {
        const actionResult = await reorderEpisodesAction({
          workId: work.id,
          episodeIds: orderedIds,
        });

        if (actionResult.success) {
          lastConfirmedEpisodesRef.current = actionResult.data.episodes;
          setSidebarEpisodes(actionResult.data.episodes);
        } else {
          setSidebarEpisodes(rollbackSnapshot);
          addToast("회차 순서 변경에 실패했습니다.", "error");
        }
      } catch (error: unknown) {
        logger.error("editor.reorder_episodes.failed", { workId: work.id }, error);
        setSidebarEpisodes(rollbackSnapshot);
        addToast("회차 순서 변경에 실패했습니다.", "error");
      } finally {
        reorderInFlightRef.current = false;
      }
    },
    [work.id, addToast],
  );

  return (
    <div className="flex h-screen flex-col bg-bg font-sans text-ink">
      {/* Full-screen loading overlay for episode creation/navigation */}
      {creatingEpisode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-bg/60">
          <div className="flex flex-col items-center gap-3">
            <div
              className="h-8 w-8 animate-spin rounded-full border-[3px] border-t-transparent"
              style={{ borderColor: "var(--border-light)", borderTopColor: "var(--coral)" }}
            />
            <span className="text-sm text-ink-muted">새 회차를 만들고 있어요...</span>
          </div>
        </div>
      )}

      {/* Title bar */}
      <EditorTitleBar
        episodeNumber={episode.episodeNumber}
        episodeTitle={episodeTitle}
        currentStatus={currentStatus}
        saveState={autosave.saveState}
        lastSavedAt={autosave.lastSavedAt}
        leftPanelOpen={leftOpen}
        rightPanelOpen={rightOpen}
        focusMode={focusMode}
        versions={versions}
        versionsLoading={versionsLoading}
        onTitleChange={handleTitleChange}
        onStatusChange={handleStatusChange}
        onManualSave={triggerManualSave}
        onRetrySave={autosave.retrySave}
        onRollback={handleRollback}
        onLoadVersions={handleLoadVersions}
        onToggleLeftPanel={handleToggleLeftPanel}
        onToggleRightPanel={handleToggleRightPanel}
        onToggleFocusMode={handleToggleFocusMode}
        onNavigateBack={handleNavigateBack}
      />

      {/* Toolbar — hidden in focus mode */}
      {!focusMode && (
        <EditorToolbar
          editor={editorInstance}
          fontId={fontId}
          fontSize={fontSize}
          documentSettings={documentSettings}
          onFontChange={handleFontChange}
          onFontSizeChange={handleFontSizeChange}
          onDocumentSettingsChange={handleDocumentSettingsChange}
          onExportTxt={handleExportTxt}
        />
      )}

      {/* Main content area: left sidebar + editor + right sidebar */}
      <div className="flex flex-1 overflow-hidden">
        {/* Episode sidebar (left) */}
        <EpisodeSidebar
          episodes={sidebarEpisodes}
          activeEpisodeId={episode.id}
          workId={work.id}
          isOpen={!focusMode && leftOpen}
          width={leftResize.width}
          isResizing={leftResize.isDragging}
          onCreateEpisode={handleCreateEpisode}
          onRenameEpisode={handleRenameEpisode}
          onDeleteEpisode={handleDeleteEpisode}
          onReorderEpisodes={handleReorderEpisodes}
          onEpisodeClick={handleEpisodeClick}
          isCreating={creatingEpisode}
        />
        {!focusMode && leftOpen && (
          <ResizeHandle
            isDragging={leftResize.isDragging}
            handleProps={leftResize.handleProps}
            side="left"
          />
        )}

        {/* Editor area */}
        <div className={`flex flex-1 justify-center overflow-y-auto${documentSettings.smoothScroll ? " smooth-scroll" : ""}`}>
          <div className="w-full max-w-[875px] px-10 py-8">
            <TiptapEditor
              initialContent={episode.contentJson as JSONContent | null}
              fontFamily={currentFont.css}
              fontSize={fontSize}
              lineHeight={documentSettings.lineHeight}
              textIndent={documentSettings.textIndent}
              paragraphSpacing={documentSettings.paragraphSpacing}
              smartQuotes={documentSettings.smartQuotes}
              autoIndent={documentSettings.autoIndent}
              showParagraphMarks={documentSettings.showParagraphMarks}
              textAlign="left"
              onUpdate={handleEditorUpdate}
              onEditorReady={handleEditorReady}
            />
          </div>
        </div>

        {/* Assistant sidebar (right) */}
        {!focusMode && rightOpen && (
          <ResizeHandle
            isDragging={rightResize.isDragging}
            handleProps={rightResize.handleProps}
            side="right"
          />
        )}
        <AssistantSidebar
          isOpen={!focusMode && rightOpen}
          activeTab={rightTab}
          onTabChange={setRightTab}
          width={rightResize.width}
          isResizing={rightResize.isDragging}
        />
      </div>

      {/* Unsaved changes dialog */}
      {showLeaveDialog && (
        <div
          className="animate-fade-in fixed inset-0 z-[200] flex items-center justify-center"
          style={{ background: "rgba(30, 41, 59, 0.5)" }}
          onClick={() => setShowLeaveDialog(false)}
        >
          <div
            className="animate-dialog-in w-[400px] rounded-[16px] bg-surface p-6 shadow-lg"
            role="dialog"
            aria-modal="true"
            aria-labelledby="leave-dialog-title"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => {
              if (event.key === "Escape") setShowLeaveDialog(false);
            }}
          >
            <h3
              id="leave-dialog-title"
              className="text-[15px] font-semibold text-ink"
            >
              저장하지 않은 변경사항이 있습니다
            </h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-ink-muted">
              저장하지 않고 나가면 마지막 저장 이후의 변경사항이 유실됩니다.
            </p>
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowLeaveDialog(false)}
                className="rounded-[8px] border px-4 py-[8px] text-[13px] font-semibold text-ink-light transition-colors hover:bg-bg-alt"
                style={{ borderColor: "var(--border)" }}
              >
                계속 작성
              </button>
              <div className="flex-1" />
              <button
                type="button"
                onClick={handleLeaveWithoutSaving}
                className="rounded-[8px] border px-4 py-[8px] text-[13px] font-semibold text-ink-muted transition-colors hover:bg-bg-alt"
                style={{ borderColor: "var(--border)" }}
              >
                나가기
              </button>
              <button
                type="button"
                onClick={handleSaveAndLeave}
                className="rounded-[8px] bg-coral px-4 py-[8px] text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
              >
                저장 후 나가기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <EditorFooter
        charCount={charCounts.charCount}
        charCountWithSpaces={charCounts.charCountWithSpaces}
        paragraphCount={charCounts.paragraphCount}
        targetChars={targetChars}
        focusMode={focusMode}
        onTargetChange={handleTargetChange}
        pomodoroSeconds={pomodoro.remainingSeconds}
        pomodoroPhase={pomodoro.phase}
        pomodoroRunning={pomodoro.isRunning}
        pomodoroSessions={pomodoro.completedSessions}
        pomodoroSettings={pomodoro.settings}
        onTogglePomodoro={pomodoro.toggle}
        onSkipPomodoro={pomodoro.skip}
        onPomodoroSettingsChange={pomodoro.updateSettings}
        phaseNotification={phaseNotification}
        onDismissNotification={handleDismissNotification}
      />
    </div>
  );
}
