"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import type { Editor } from "@tiptap/react";
import type { JSONContent } from "@tiptap/react";
import type { Episode, EpisodeStatus, EpisodeSummary } from "@/core/types/episode";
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
} from "@/features/editor/actions";
import { useResizable } from "@/core/hooks/use-resizable";
import { TiptapEditor } from "./tiptap-editor";
import { EditorTitleBar } from "./editor-title-bar";
import { EditorToolbar } from "./editor-toolbar";
import { EditorFooter } from "./editor-footer";
import { ResizeHandle } from "@/core/ui/resize-handle";
import { useEditorApi } from "../hooks/use-editor-api";
import { useAutosave } from "../hooks/use-autosave";
import { useWritingTimer } from "../hooks/use-writing-timer";
import { useLocalBackup } from "../hooks/use-local-backup";
import {
  createEntityHighlightPlugin,
  setHighlightEntitiesImmediate,
} from "@/core/ui/editor/entity-highlight-plugin";
import type { HighlightEntity } from "@/core/ui/editor/entity-highlight-plugin";

interface EditorPageContentProps {
  work: Work;
  episode: Episode;
  episodes: EpisodeSummary[];
  codexSidebar?: React.ReactNode;
  textSelectionBar?: React.ReactNode;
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

const LazyEpisodeSidebar = dynamic(
  () =>
    import("./episode-sidebar").then((module) => ({
      default: module.EpisodeSidebar,
    })),
  {
    ssr: false,
    loading: () => (
      <div
        className="h-full shrink-0 border-r border-border-light bg-surface/70"
        style={{ width: 262 }}
        aria-hidden="true"
      />
    ),
  },
);

const LazyAssistantSidebar = dynamic(
  () =>
    import("./assistant-sidebar").then((module) => ({
      default: module.AssistantSidebar,
    })),
  {
    ssr: false,
    loading: () => (
      <div
        className="h-full shrink-0 border-l border-border-light bg-surface/70"
        style={{ width: 362 }}
        aria-hidden="true"
      />
    ),
  },
);

export function EditorPageContent({
  work,
  episode: initialEpisode,
  episodes: initialEpisodes,
  codexSidebar,
  textSelectionBar,
}: EditorPageContentProps) {
  const router = useRouter();
  const { addToast } = useToast();
  const editorRef = useRef<Editor | null>(null);
  const [editorInstance, setEditorInstance] = useState<Editor | null>(null);

  // Active episode state — enables client-side episode switching without server round-trip
  const [episode, setEpisode] = useState(initialEpisode);
  const [isSwitchingEpisode, setIsSwitchingEpisode] = useState(false);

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
    } catch (error: unknown) {
      logger.warn("editor.load_prefs_failed", undefined, error);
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

  const fontIdRef = useRef(fontId);
  fontIdRef.current = fontId;
  const fontSizeRef = useRef(fontSize);
  fontSizeRef.current = fontSize;
  const documentSettingsRef = useRef(documentSettings);
  documentSettingsRef.current = documentSettings;

  const handleFontChange = useCallback(
    (id: string) => {
      setFontId(id);
      persistPrefs(id, fontSizeRef.current, documentSettingsRef.current);
    },
    [persistPrefs],
  );

  const handleFontSizeChange = useCallback(
    (size: number) => {
      setFontSize(size);
      persistPrefs(fontIdRef.current, size, documentSettingsRef.current);
    },
    [persistPrefs],
  );

  const handleDocumentSettingsChange = useCallback(
    (settings: EditorDocumentSettings) => {
      setDocumentSettings(settings);
      persistPrefs(fontIdRef.current, fontSizeRef.current, settings);
    },
    [persistPrefs],
  );

  // Episode title (local editable state) + sidebar episodes list
  const [episodeTitle, setEpisodeTitle] = useState(episode.title);
  const [sidebarEpisodes, setSidebarEpisodes] = useState(initialEpisodes);
  const reorderInFlightRef = useRef(false);
  const lastConfirmedEpisodesRef = useRef(initialEpisodes);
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

  // --- Entity highlight plugin ---
  const editorAreaRef = useRef<HTMLDivElement>(null);

  // Stable entity-click handler: opens sidebar panel + broadcasts event
  const handleEntityClick = useCallback(
    (entityId: string) => {
      // Ensure codex sidebar is visible before dispatching open event
      setRightOpen(true);
      setRightTab("codex");
      if (focusMode) setFocusMode(false);
      requestAnimationFrame(() => {
        window.dispatchEvent(
          new CustomEvent("codex-open-entry", { detail: { entryId: entityId } }),
        );
      });
    },
    [focusMode],
  );

  // Create plugin once (stable ref to avoid re-registering)
  const highlightPluginRef = useRef<ReturnType<typeof createEntityHighlightPlugin> | null>(null);
  if (!highlightPluginRef.current) {
    highlightPluginRef.current = createEntityHighlightPlugin({
      onEntityClick: (entityId) => {
        // Use a dispatch to avoid stale closure
        window.dispatchEvent(
          new CustomEvent("entity-highlight-click", { detail: { entityId } }),
        );
      },
    });
  }

  // Bridge plugin click event to the actual handler (avoids stale closure in plugin)
  useEffect(() => {
    function handlePluginClick(event: Event) {
      const entityId = (event as CustomEvent<{ entityId: string }>).detail?.entityId;
      if (entityId) handleEntityClick(entityId);
    }
    window.addEventListener("entity-highlight-click", handlePluginClick);
    return () => window.removeEventListener("entity-highlight-click", handlePluginClick);
  }, [handleEntityClick]);

  // Ensure codex sidebar is visible when requested (e.g. from TextSelectionBar search/create)
  const ensureCodexVisible = useCallback(() => {
    setRightOpen(true);
    setRightTab("codex");
    if (focusMode) setFocusMode(false);
  }, [focusMode]);

  useEffect(() => {
    function handleEnsureVisible() {
      ensureCodexVisible();
    }
    window.addEventListener("codex-ensure-visible", handleEnsureVisible);
    return () => window.removeEventListener("codex-ensure-visible", handleEnsureVisible);
  }, [ensureCodexVisible]);

  // Buffer entities if they arrive before editor is ready
  const pendingEntitiesRef = useRef<HighlightEntity[] | null>(null);

  // Listen for codex-entities-loaded to update highlight decorations
  useEffect(() => {
    function handleEntitiesLoaded(event: Event) {
      const entities = (
        event as CustomEvent<{
          entities: HighlightEntity[];
        }>
      ).detail?.entities;
      if (!entities) return;

      const editor = editorRef.current;
      if (!editor?.view) {
        // Editor not ready yet — buffer for replay in handleEditorReady
        pendingEntitiesRef.current = entities;
        return;
      }

      setHighlightEntitiesImmediate(editor.view, entities);
    }

    window.addEventListener("codex-entities-loaded", handleEntitiesLoaded);
    return () => window.removeEventListener("codex-entities-loaded", handleEntitiesLoaded);
  }, []);

  // --- Editor callbacks ---
  const handleEditorUpdate = useCallback((editor: Editor) => {
    setCharCounts(updateCharCounts(editor));
  }, []);

  const handleEditorReady = useCallback((editor: Editor) => {
    editorRef.current = editor;
    setEditorInstance(editor);
    setCharCounts(updateCharCounts(editor));

    // Register entity highlight plugin
    if (highlightPluginRef.current) {
      editor.registerPlugin(highlightPluginRef.current);
    }

    // Replay buffered entities that arrived before editor was ready
    if (pendingEntitiesRef.current && editor.view) {
      setHighlightEntitiesImmediate(editor.view, pendingEntitiesRef.current);
      pendingEntitiesRef.current = null;
    }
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
        setSidebarEpisodes(lastConfirmedEpisodesRef.current);
      }
    },
    [work.id, episode.id, episode.title, addToast],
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
        setSidebarEpisodes(lastConfirmedEpisodesRef.current);
      }
    },
    [work.id, episode.id, episode.status, addToast],
  );

  const [versionsLoading, setVersionsLoading] = useState(false);

  const handleLoadVersions = useCallback(async () => {
    // Show spinner only on first load; subsequent opens show stale data instantly
    if (versions.length === 0) setVersionsLoading(true);
    const versionsResult = await editorApi.listVersions();
    if (versionsResult.success) {
      setVersions(versionsResult.data.versions);
    } else {
      logger.warn("editor.load_versions_failed", {
        workId: work.id,
        episodeId: episode.id,
        errorCode: versionsResult.error.code,
      });
    }
    setVersionsLoading(false);
  }, [editorApi, versions.length, work.id, episode.id]);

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
  const { triggerManualSave, triggerSaveOnly, saveState } = autosave;
  const handleManualSave = useCallback(() => {
    void triggerManualSave();
  }, [triggerManualSave]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const isMod = event.metaKey || event.ctrlKey;

      if (isMod && event.key === "s") {
        event.preventDefault();
        handleManualSave();
      }

      if (isMod && event.key === "k") {
        event.preventDefault();
        if (focusMode) setFocusMode(false);
        setRightOpen(true);
        setRightTab("codex");
        requestAnimationFrame(() => {
          window.dispatchEvent(new CustomEvent("codex-search-focus"));
        });
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [handleManualSave, focusMode]);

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
  type PendingNavTarget =
    | { type: "back" }
    | { type: "episode"; episodeId: string };
  const [pendingNavTarget, setPendingNavTarget] =
    useState<PendingNavTarget | null>(null);

  const handleNavigateBack = useCallback(() => {
    if (saveState === "dirty" || saveState === "saving") {
      setPendingNavTarget({ type: "back" });
    } else {
      router.push(`/works/${work.id}`);
    }
  }, [saveState, router, work.id]);

  const awaitSaveBeforeNavigation = useCallback(async () => {
    try {
      // saveOnly (no snapshot) — content save is fast; snapshot is a slow
      // follow-up that was causing the 2s timeout to fire after onSaveSuccess.
      const saveOutcome = await triggerSaveOnly();

      if (!saveOutcome) {
        addToast("저장에 실패했지만 페이지를 이동합니다.", "error");
      }
    } catch (error: unknown) {
      logger.error(
        "editor.save_before_navigation.failed",
        { workId: work.id, episodeId: episode.id },
        error,
      );
      addToast("저장 중 오류가 발생했지만 페이지를 이동합니다.", "error");
    }
  }, [triggerSaveOnly, addToast, work.id, episode.id]);

  const resolveNavTargetUrl = useCallback(
    (target: PendingNavTarget) =>
      target.type === "back"
        ? `/works/${work.id}`
        : `/editor/${work.id}/${target.episodeId}`,
    [work.id],
  );

  // --- Client-side episode switch (no server round-trip) ---
  const switchToEpisode = useCallback(
    async (targetEpisodeId: string) => {
      setIsSwitchingEpisode(true);
      const fetchResult = await editorApi.fetchFullEpisode(work.id, targetEpisodeId);
      setIsSwitchingEpisode(false);

      if (!fetchResult.success) {
        addToast("회차를 불러오지 못했습니다.", "error");
        return;
      }

      const newEpisode = fetchResult.data;

      // Swap editor content in-place
      const editor = editorRef.current;
      if (editor && newEpisode.contentJson) {
        editor.commands.setContent(newEpisode.contentJson as JSONContent);
      } else if (editor) {
        editor.commands.clearContent();
      }

      // Update all episode-dependent state
      setEpisode(newEpisode);
      setEpisodeTitle(newEpisode.title);
      setCurrentStatus(newEpisode.status);
      setCharCounts({
        charCount: newEpisode.charCount,
        charCountWithSpaces: newEpisode.charCountWithSpaces,
        paragraphCount: 0,
      });
      setVersions([]);
      writingTimer.reset(newEpisode.writingTimeSeconds);

      // Notify codex sidebar of new episode text so detected entities update
      window.dispatchEvent(
        new CustomEvent("codex-episode-text-changed", {
          detail: { text: newEpisode.contentText ?? "" },
        }),
      );

      // Update URL without server navigation
      window.history.pushState(null, "", `/editor/${work.id}/${targetEpisodeId}`);
    },
    [editorApi, work.id, addToast, writingTimer],
  );

  const handleSaveAndLeave = useCallback(async () => {
    const target = pendingNavTarget;
    setPendingNavTarget(null);
    await awaitSaveBeforeNavigation();
    if (!target) return;
    if (target.type === "back") {
      router.push(resolveNavTargetUrl(target));
    } else {
      await switchToEpisode(target.episodeId);
    }
  }, [pendingNavTarget, awaitSaveBeforeNavigation, router, resolveNavTargetUrl, switchToEpisode]);

  // --- Episode switch: show dialog if dirty, switch client-side if clean ---
  const handleEpisodeClick = useCallback(
    (episodeId: string) => {
      if (episodeId === episode.id) {
        return;
      }

      if (saveState === "dirty" || saveState === "saving" || saveState === "error") {
        setPendingNavTarget({ type: "episode", episodeId });
        return;
      }

      void switchToEpisode(episodeId);
    },
    [episode.id, saveState, switchToEpisode],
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
        setSidebarEpisodes(lastConfirmedEpisodesRef.current);
        if (episodeId === episode.id) setEpisodeTitle(episode.title);
      }
    },
    [work.id, episode.id, episode.title, addToast],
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
          .filter((ep): ep is EpisodeSummary => ep !== null);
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
        onManualSave={handleManualSave}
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
      <div
        className="flex flex-1 overflow-hidden"
        style={{
          "--modal-offset-left": `${!focusMode && leftOpen ? leftResize.width + 5 : 0}px`,
          "--modal-offset-right": `${!focusMode && rightOpen ? rightResize.width + 5 : 0}px`,
        } as React.CSSProperties}
      >
        {/* Episode sidebar (left) */}
        <LazyEpisodeSidebar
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
        <div
          ref={editorAreaRef}
          className={`relative flex flex-1 justify-center overflow-y-auto transition-opacity duration-150${documentSettings.smoothScroll ? " smooth-scroll" : ""}${isSwitchingEpisode ? " pointer-events-none opacity-40" : ""}`}
        >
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
          {textSelectionBar}
        </div>

        {/* Assistant sidebar (right) */}
        {!focusMode && rightOpen && (
          <ResizeHandle
            isDragging={rightResize.isDragging}
            handleProps={rightResize.handleProps}
            side="right"
          />
        )}
        <LazyAssistantSidebar
          isOpen={!focusMode && rightOpen}
          activeTab={rightTab}
          onTabChange={setRightTab}
          codexContent={codexSidebar}
          width={rightResize.width}
          isResizing={rightResize.isDragging}
        />
      </div>

      {/* Leave editor dialog (back button) */}
      {pendingNavTarget?.type === "back" && (
        <div
          className="animate-fade-in fixed inset-0 z-[200] flex items-center justify-center"
          style={{ background: "rgba(30, 41, 59, 0.5)" }}
          onClick={() => setPendingNavTarget(null)}
        >
          <div
            className="animate-dialog-in w-[400px] rounded-[16px] bg-surface p-6 shadow-lg"
            role="dialog"
            aria-modal="true"
            aria-labelledby="leave-dialog-title"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => {
              if (event.key === "Escape") setPendingNavTarget(null);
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
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPendingNavTarget(null)}
                className="rounded-[8px] border px-4 py-[8px] text-[13px] font-semibold text-ink-light transition-colors hover:bg-bg-alt"
                style={{ borderColor: "var(--border)" }}
              >
                계속 작성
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

      {/* Switch episode dialog (sidebar) */}
      {pendingNavTarget?.type === "episode" && (
        <div
          className="animate-fade-in fixed inset-0 z-[200] flex items-center justify-center"
          style={{ background: "rgba(30, 41, 59, 0.5)" }}
          onClick={() => setPendingNavTarget(null)}
        >
          <div
            className="animate-dialog-in w-[400px] rounded-[16px] bg-surface p-6 shadow-lg"
            role="dialog"
            aria-modal="true"
            aria-labelledby="switch-dialog-title"
            onClick={(event) => event.stopPropagation()}
            onKeyDown={(event) => {
              if (event.key === "Escape") setPendingNavTarget(null);
            }}
          >
            <h3
              id="switch-dialog-title"
              className="text-[15px] font-semibold text-ink"
            >
              현재 회차에 저장하지 않은 변경사항이 있습니다
            </h3>
            <p className="mt-1.5 text-[13px] leading-relaxed text-ink-muted">
              다른 회차로 이동하기 전에 변경사항을 저장합니다.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPendingNavTarget(null)}
                className="rounded-[8px] border px-4 py-[8px] text-[13px] font-semibold text-ink-light transition-colors hover:bg-bg-alt"
                style={{ borderColor: "var(--border)" }}
              >
                취소
              </button>
              <button
                type="button"
                onClick={handleSaveAndLeave}
                className="rounded-[8px] bg-coral px-4 py-[8px] text-[13px] font-semibold text-white transition-opacity hover:opacity-90"
              >
                저장 후 이동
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
      />
    </div>
  );
}
