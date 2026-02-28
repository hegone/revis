"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
import {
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

export function EditorPageContent({
  work,
  episode,
  episodes,
}: EditorPageContentProps) {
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

  // Formatting state
  const [fontId, setFontId] = useState("noto-sans");
  const [fontSize, setFontSize] = useState(16);
  const [documentSettings, setDocumentSettings] = useState<EditorDocumentSettings>(
    DEFAULT_DOCUMENT_SETTINGS,
  );

  // Episode title (local editable state) + sidebar episodes list
  const [episodeTitle, setEpisodeTitle] = useState(episode.title);
  const [sidebarEpisodes, setSidebarEpisodes] = useState(episodes);
  const [currentStatus, setCurrentStatus] = useState<EpisodeStatus>(episode.status);

  // Version history
  const [versions, setVersions] = useState<VersionMetadata[]>([]);

  // Target character count (user-adjustable)
  const [targetChars, setTargetChars] = useState(DEFAULT_CHAR_TARGET);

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
      const statusResult = await updateEpisodeStatusAction({
        workId: work.id,
        episodeId: episode.id,
        status: newStatus,
      });
      if (!statusResult.success) {
        addToast("상태 변경에 실패했습니다.", "error");
        setCurrentStatus(episode.status);
      }
    },
    [work.id, episode.id, episode.status, addToast],
  );

  const handleLoadVersions = useCallback(async () => {
    const versionsResult = await editorApi.listVersions();
    if (versionsResult.success) {
      setVersions(versionsResult.data.versions);
    }
  }, [editorApi]);

  const handleRollback = useCallback(
    async (targetVersionNo: number) => {
      const rollbackResult = await editorApi.rollback(targetVersionNo);
      if (rollbackResult.success) {
        addToast(`버전 ${targetVersionNo}으로 복원되었습니다.`);
        window.location.reload();
      } else {
        addToast("버전 복원에 실패했습니다.", "error");
      }
    },
    [editorApi, addToast],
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
  const { triggerManualSave } = autosave;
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

  return (
    <div className="flex h-screen flex-col bg-bg font-sans text-ink">
      {/* Title bar */}
      <EditorTitleBar
        workId={work.id}
        episodeNumber={episode.episodeNumber}
        episodeTitle={episodeTitle}
        currentStatus={currentStatus}
        saveState={autosave.saveState}
        lastSavedAt={autosave.lastSavedAt}
        leftPanelOpen={leftOpen}
        rightPanelOpen={rightOpen}
        focusMode={focusMode}
        versions={versions}
        onTitleChange={handleTitleChange}
        onStatusChange={handleStatusChange}
        onManualSave={triggerManualSave}
        onRetrySave={autosave.retrySave}
        onRollback={handleRollback}
        onLoadVersions={handleLoadVersions}
        onToggleLeftPanel={handleToggleLeftPanel}
        onToggleRightPanel={handleToggleRightPanel}
        onToggleFocusMode={handleToggleFocusMode}
      />

      {/* Toolbar — hidden in focus mode */}
      {!focusMode && (
        <EditorToolbar
          editor={editorInstance}
          fontId={fontId}
          fontSize={fontSize}
          documentSettings={documentSettings}
          onFontChange={setFontId}
          onFontSizeChange={setFontSize}
          onDocumentSettingsChange={setDocumentSettings}
          onExportTxt={handleExportTxt}
        />
      )}

      {/* Main content area: left sidebar + editor + right sidebar */}
      <div className="flex flex-1 overflow-hidden">
        {/* Episode sidebar (left) */}
        {!focusMode && (
          <>
            <EpisodeSidebar
              episodes={sidebarEpisodes}
              activeEpisodeId={episode.id}
              workId={work.id}
              isOpen={leftOpen}
              width={leftResize.width}
            />
            {leftOpen && (
              <ResizeHandle
                isDragging={leftResize.isDragging}
                handleProps={leftResize.handleProps}
                side="left"
              />
            )}
          </>
        )}

        {/* Editor area */}
        <div className="flex flex-1 justify-center overflow-y-auto">
          <div className="w-full max-w-[875px] px-10 py-8">
            <TiptapEditor
              initialContent={episode.contentJson as JSONContent | null}
              fontFamily={currentFont.css}
              fontSize={fontSize}
              lineHeight={documentSettings.lineHeight}
              textIndent={documentSettings.textIndent}
              textAlign="left"
              onUpdate={handleEditorUpdate}
              onEditorReady={handleEditorReady}
            />
          </div>
        </div>

        {/* Assistant sidebar (right) */}
        {!focusMode && (
          <>
            {rightOpen && (
              <ResizeHandle
                isDragging={rightResize.isDragging}
                handleProps={rightResize.handleProps}
                side="right"
              />
            )}
            <AssistantSidebar
              isOpen={rightOpen}
              activeTab={rightTab}
              onTabChange={setRightTab}
              width={rightResize.width}
            />
          </>
        )}
      </div>

      {/* Footer */}
      <EditorFooter
        charCount={charCounts.charCount}
        charCountWithSpaces={charCounts.charCountWithSpaces}
        paragraphCount={charCounts.paragraphCount}
        targetChars={targetChars}
        timerSeconds={writingTimer.elapsedSeconds}
        timerRunning={writingTimer.isRunning}
        focusMode={focusMode}
        onToggleTimer={writingTimer.toggle}
        onTargetChange={setTargetChars}
      />
    </div>
  );
}
