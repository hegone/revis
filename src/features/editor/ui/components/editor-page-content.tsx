"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Editor } from "@tiptap/react";
import type { JSONContent } from "@tiptap/react";
import type { Episode, EpisodeStatus, EpisodeSummary } from "@/core/types/episode";
import type { Work } from "@/core/types/work";
import type { VersionMetadata } from "@/features/editor/types";
import { formatEpisodeLabel } from "@/core/utils/episode-format";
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
import { requestProofreadAction } from "@/features/proofread/actions";
import { useResizable } from "@/core/hooks/use-resizable";
import {
  dispatchEditorCodexEvent,
  useEditorCodexEvent,
} from "@/core/hooks/editor-codex-events";
import { useEditorApi } from "../hooks/use-editor-api";
import { useAutosave } from "../hooks/use-autosave";
import { useWritingTimer } from "../hooks/use-writing-timer";
import { useLocalBackup } from "../hooks/use-local-backup";
import { useEditorDisplayPreferences } from "@/features/editor/ui/hooks/use-editor-display-preferences";
import {
  EditorPagePresentation,
  type PendingNavTarget,
} from "@/features/editor/ui/components/editor-page-presentation";
import {
  createEntityHighlightPlugin,
  setHighlightEntitiesImmediate,
} from "@/core/ui/editor/entity-highlight-plugin";
import type { HighlightEntity } from "@/core/ui/editor/entity-highlight-plugin";
import { PROOFREAD_PERFORMANCE_WARNING_TEXT_LENGTH } from "@/features/proofread/types";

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

  const {
    fontId,
    fontSize,
    documentSettings,
    targetChars,
    currentFont,
    handleFontChange,
    handleFontSizeChange,
    handleDocumentSettingsChange,
    handleTargetChange,
  } = useEditorDisplayPreferences();

  // Episode title (local editable state) + sidebar episodes list
  const [episodeTitle, setEpisodeTitle] = useState(episode.title);
  const [sidebarEpisodes, setSidebarEpisodes] = useState(initialEpisodes);
  const reorderInFlightRef = useRef(false);
  const lastConfirmedEpisodesRef = useRef(initialEpisodes);
  const [currentStatus, setCurrentStatus] = useState<EpisodeStatus>(episode.status);
  const [proofreadState, setProofreadState] = useState<"idle" | "requesting">("idle");

  // Commit current sidebar state as the rollback target for future failures.
  const commitSidebarSnapshot = useCallback(() => {
    setSidebarEpisodes((current) => {
      lastConfirmedEpisodesRef.current = current;
      return current;
    });
  }, []);

  // Version history
  const [versions, setVersions] = useState<VersionMetadata[]>([]);

  // Character counts — computed from editor text
  const [charCounts, setCharCounts] = useState({
    charCount: episode.charCount,
    charCountWithSpaces: episode.charCountWithSpaces,
    paragraphCount: 0,
  });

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
  const handleEntityClickRef = useRef<(entityId: string) => void>(() => undefined);

  // Stable entity-click handler: opens sidebar panel + broadcasts event
  const handleEntityClick = useCallback(
    (entityId: string) => {
      // Ensure codex sidebar is visible before dispatching open event
      setRightOpen(true);
      setRightTab("codex");
      if (focusMode) setFocusMode(false);
      requestAnimationFrame(() => {
        dispatchEditorCodexEvent("openEntry", { entryId: entityId });
      });
    },
    [focusMode],
  );
  handleEntityClickRef.current = handleEntityClick;

  // Create plugin once (stable ref to avoid re-registering)
  const highlightPluginRef = useRef<ReturnType<typeof createEntityHighlightPlugin> | null>(null);
  if (!highlightPluginRef.current) {
    highlightPluginRef.current = createEntityHighlightPlugin({
      onEntityClick: (entityId) => {
        handleEntityClickRef.current(entityId);
      },
    });
  }

  // Ensure codex sidebar is visible when requested (e.g. from TextSelectionBar search/create)
  const ensureCodexVisible = useCallback(() => {
    setRightOpen(true);
    setRightTab("codex");
    if (focusMode) setFocusMode(false);
  }, [focusMode]);

  useEditorCodexEvent("ensureVisible", () => {
    ensureCodexVisible();
  });

  // Buffer entities if they arrive before editor is ready
  const pendingEntitiesRef = useRef<HighlightEntity[] | null>(null);

  // Listen for bridge-provided entity updates to refresh highlight decorations
  useEditorCodexEvent("entitiesLoaded", (detail) => {
    const entities = detail?.entities;
    if (!entities) return;

    const editor = editorRef.current;
    if (!editor?.view) {
      // Editor not ready yet — buffer for replay in handleEditorReady
      pendingEntitiesRef.current = entities;
      return;
    }

    setHighlightEntitiesImmediate(editor.view, entities);
  });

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
        const confirmedTitle = lastConfirmedEpisodesRef.current.find((ep) => ep.id === episode.id)?.title ?? episode.title;
        setEpisodeTitle(confirmedTitle);
        setSidebarEpisodes(lastConfirmedEpisodesRef.current);
      } else {
        commitSidebarSnapshot();
      }
    },
    [work.id, episode.id, episode.title, addToast, commitSidebarSnapshot],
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
        const confirmedStatus = lastConfirmedEpisodesRef.current.find((ep) => ep.id === episode.id)?.status ?? episode.status;
        setCurrentStatus(confirmedStatus);
        setSidebarEpisodes(lastConfirmedEpisodesRef.current);
      } else {
        commitSidebarSnapshot();
      }
    },
    [work.id, episode.id, episode.status, addToast, commitSidebarSnapshot],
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

  const proofreadWarningMessage =
    charCounts.charCountWithSpaces > PROOFREAD_PERFORMANCE_WARNING_TEXT_LENGTH
      ? "3만자 이상은 교정 시간이 더 오래 걸릴 수 있어요."
      : null;

  const handleRequestProofread = useCallback(async () => {
    if (proofreadState === "requesting") {
      return;
    }

    setProofreadState("requesting");

    try {
      if (saveState === "dirty" || saveState === "saving" || saveState === "error") {
        const didSave = await triggerSaveOnly();
        if (!didSave) {
          addToast("저장에 실패해 최신 원고로 교정을 시작하지 못했습니다.", "error");
          return;
        }
      }

      const result = await requestProofreadAction({
        workId: work.id,
        episodeId: episode.id,
      });

      if (!result.success) {
        addToast(result.error.message, "error");
        return;
      }

      for (const warning of result.data.warnings) {
        addToast(warning.message, "warning");
      }

      addToast(
        result.data.chunkCount > 1
          ? `교정을 완료했습니다. ${result.data.chunkCount}개 청크로 나누어 처리했어요.`
          : "교정을 완료했습니다.",
      );
    } catch (error: unknown) {
      logger.error(
        "editor.proofread_request.failed",
        { workId: work.id, episodeId: episode.id },
        error,
      );
      addToast("교정 요청 중 오류가 발생했습니다. 다시 시도해주세요.", "error");
    } finally {
      setProofreadState("idle");
    }
  }, [
    addToast,
    episode.id,
    proofreadState,
    saveState,
    triggerSaveOnly,
    work.id,
  ]);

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
          dispatchEditorCodexEvent("searchFocus");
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
      dispatchEditorCodexEvent("episodeTextChanged", {
        text: newEpisode.contentText ?? "",
      });

      // Snapshot sidebar so the new episode context starts with a fresh confirmed baseline
      commitSidebarSnapshot();

      // Update URL without server navigation
      window.history.pushState(null, "", `/editor/${work.id}/${targetEpisodeId}`);
    },
    [editorApi, work.id, addToast, writingTimer, commitSidebarSnapshot],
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
    anchor.download = `${formatEpisodeLabel(episode.episodeNumber)}_${episodeTitle ?? "untitled"}.txt`;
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
        if (episodeId === episode.id) {
          const confirmedTitle = lastConfirmedEpisodesRef.current.find((ep) => ep.id === episode.id)?.title ?? episode.title;
          setEpisodeTitle(confirmedTitle);
        }
      } else {
        commitSidebarSnapshot();
      }
    },
    [work.id, episode.id, episode.title, addToast, commitSidebarSnapshot],
  );

  // --- Delete episode from sidebar ---
  const handleDeleteEpisode = useCallback(
    async (episodeId: string) => {
      const rollbackSnapshot = [...sidebarEpisodes];

      // Optimistic: remove immediately, then sync with server-canonical list.
      const remaining = sidebarEpisodes.filter((ep) => ep.id !== episodeId);

      setSidebarEpisodes(remaining);
      const deleteResult = await deleteEpisodeAction({
        workId: work.id,
        episodeId,
      });
      if (!deleteResult.success) {
        addToast("회차 삭제에 실패했습니다.", "error");
        setSidebarEpisodes(rollbackSnapshot);
        return;
      }

      const canonicalEpisodes = deleteResult.data.episodes;
      lastConfirmedEpisodesRef.current = canonicalEpisodes;
      setSidebarEpisodes(canonicalEpisodes);
      addToast("회차가 삭제되었습니다.");

      if (episodeId === episode.id) {
        router.push(`/works/${work.id}`);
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
    <EditorPagePresentation
      workId={work.id}
      episode={episode}
      episodeTitle={episodeTitle}
      currentStatus={currentStatus}
      editorInstance={editorInstance}
      sidebarEpisodes={sidebarEpisodes}
      layout={{
        leftOpen,
        rightOpen,
        focusMode,
        rightTab,
        leftResize,
        rightResize,
      }}
      transitions={{
        creatingEpisode,
        isSwitchingEpisode,
        pendingNavTarget,
        setPendingNavTarget,
      }}
      saveState={{
        versions,
        versionsLoading,
        saveState: autosave.saveState,
        lastSavedAt: autosave.lastSavedAt,
      }}
      display={{
        fontId,
        fontSize,
        currentFontCss: currentFont.css,
        documentSettings,
        targetChars,
        charCounts,
        proofreadState,
        proofreadWarningMessage,
      }}
      actions={{
        onTitleChange: handleTitleChange,
        onStatusChange: handleStatusChange,
        onToggleLeftPanel: handleToggleLeftPanel,
        onToggleRightPanel: handleToggleRightPanel,
        onToggleFocusMode: handleToggleFocusMode,
        onNavigateBack: handleNavigateBack,
        onCreateEpisode: handleCreateEpisode,
        onRenameEpisode: handleRenameEpisode,
        onDeleteEpisode: handleDeleteEpisode,
        onReorderEpisodes: handleReorderEpisodes,
        onEpisodeClick: handleEpisodeClick,
        onEditorUpdate: handleEditorUpdate,
        onEditorReady: handleEditorReady,
        onRightTabChange: setRightTab,
      }}
      saveActions={{
        onManualSave: handleManualSave,
        onRetrySave: autosave.retrySave,
        onRollback: handleRollback,
        onLoadVersions: handleLoadVersions,
        onSaveAndLeave: handleSaveAndLeave,
      }}
      displayActions={{
        onFontChange: handleFontChange,
        onFontSizeChange: handleFontSizeChange,
        onDocumentSettingsChange: handleDocumentSettingsChange,
        onExportTxt: handleExportTxt,
        onTargetChange: handleTargetChange,
        onRequestProofread: handleRequestProofread,
      }}
      textSelectionBar={textSelectionBar}
      codexSidebar={codexSidebar}
    />
  );
}
