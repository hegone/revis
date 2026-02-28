"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { updateEpisodeStatusAction } from "@/features/works/actions";
import { TiptapEditor } from "./tiptap-editor";
import { EditorTitleBar } from "./editor-title-bar";
import { EditorToolbar } from "./editor-toolbar";
import { EditorFooter } from "./editor-footer";
import { EpisodeSidebar } from "./episode-sidebar";
import { AssistantSidebar } from "./assistant-sidebar";
import { useEditorApi } from "../hooks/use-editor-api";
import { useAutosave } from "../hooks/use-autosave";
import { useWritingTimer } from "../hooks/use-writing-timer";
import { useLocalBackup } from "../hooks/use-local-backup";

interface EditorPageContentProps {
  work: Work;
  episode: Episode;
  episodes: Episode[];
}

export function EditorPageContent({
  work,
  episode,
  episodes,
}: EditorPageContentProps) {
  const { addToast } = useToast();
  const editorRef = useRef<Editor | null>(null);

  // Panel visibility state
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [rightTab, setRightTab] = useState<
    "codex" | "contradiction" | "foreshadow"
  >("codex");
  const [focusMode, setFocusMode] = useState(false);

  // Formatting state
  const [fontId, setFontId] = useState("noto-sans");
  const [fontSize, setFontSize] = useState(16);
  const [align] = useState<"left" | "center" | "right">("left");
  const [documentSettings, setDocumentSettings] = useState<EditorDocumentSettings>(
    DEFAULT_DOCUMENT_SETTINGS,
  );

  // Episode title (local editable state)
  const [episodeTitle, setEpisodeTitle] = useState(episode.title);
  const [currentStatus, setCurrentStatus] = useState<EpisodeStatus>(episode.status);

  // Version history
  const [versions, setVersions] = useState<VersionMetadata[]>([]);

  // Character counts — computed from editor text
  const [charCounts, setCharCounts] = useState({
    charCount: episode.charCount,
    charCountWithSpaces: episode.charCountWithSpaces,
    paragraphCount: 0,
  });

  const currentFont =
    EDITOR_FONTS.find((f) => f.id === fontId) ?? EDITOR_FONTS[0];

  // --- Hooks ---
  const editorApi = useEditorApi(work.id, episode.id);

  const writingTimer = useWritingTimer({
    initialSeconds: episode.writingTimeSeconds,
  });

  const autosave = useAutosave({
    editor: editorRef.current,
    workId: work.id,
    episodeId: episode.id,
    initialVersion: episode.version,
    autosaveFn: editorApi.autosave,
    createSnapshotFn: editorApi.createSnapshot,
    consumeTimerDelta: writingTimer.consumeDelta,
    onSaveSuccess: useCallback(
      (savedAt: string) => {
        localBackupControls.clearBackup();
        addToast(`저장 완료 (${new Date(savedAt).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit" })})`);
      },
      // eslint-disable-next-line react-hooks/exhaustive-deps -- stable references
      [],
    ),
    onSaveError: useCallback(
      (code: string) => {
        if (code === "CONCURRENT_UPDATE") {
          addToast("다른 탭에서 수정된 내용이 있습니다. 새로고침해주세요.", "error");
        } else {
          addToast("저장에 실패했습니다. 재시도해주세요.", "error");
        }
      },
      // eslint-disable-next-line react-hooks/exhaustive-deps -- stable references
      [],
    ),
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

  // --- Editor callbacks ---
  const handleEditorUpdate = useCallback((editor: Editor) => {
    const plainText = editor.getText();
    const counts = computeEditorCharCounts(plainText);
    const paragraphs = plainText.split("\n").filter((line) => line.trim().length > 0).length;
    setCharCounts({
      charCount: counts.charCount,
      charCountWithSpaces: counts.charCountWithSpaces,
      paragraphCount: paragraphs,
    });
  }, []);

  const handleEditorReady = useCallback((editor: Editor) => {
    editorRef.current = editor;
    // Compute initial char counts from editor content
    const plainText = editor.getText();
    const counts = computeEditorCharCounts(plainText);
    const paragraphs = plainText.split("\n").filter((line) => line.trim().length > 0).length;
    setCharCounts({
      charCount: counts.charCount,
      charCountWithSpaces: counts.charCountWithSpaces,
      paragraphCount: paragraphs,
    });
  }, []);

  // --- Title bar callbacks ---
  const handleTitleChange = useCallback(
    (newTitle: string) => {
      setEpisodeTitle(newTitle || null);
      // Title changes are persisted via the next autosave or could use a separate action
      // For now, just update local state
    },
    [],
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
      setVersions(
        (versionsResult.data as { versions: VersionMetadata[] }).versions,
      );
    }
  }, [editorApi]);

  const handleRollback = useCallback(
    async (targetVersionNo: number) => {
      const rollbackResult = await editorApi.rollback(targetVersionNo);
      if (rollbackResult.success) {
        addToast(`버전 ${targetVersionNo}으로 복원되었습니다.`);
        // Reload the page to get fresh data from server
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

  // --- Keyboard shortcuts ---
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const isMod = event.metaKey || event.ctrlKey;

      if (isMod && event.key === "s") {
        event.preventDefault();
        autosave.triggerManualSave();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [autosave]);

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

  // Memoize align for toolbar sync
  const currentAlign = useMemo(() => align, [align]);

  return (
    <div className="flex h-screen flex-col bg-bg font-sans text-ink">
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
        onTitleChange={handleTitleChange}
        onStatusChange={handleStatusChange}
        onManualSave={autosave.triggerManualSave}
        onRetrySave={autosave.retrySave}
        onRollback={handleRollback}
        onLoadVersions={handleLoadVersions}
        onToggleLeftPanel={() => setLeftOpen((prev) => !prev)}
        onToggleRightPanel={() => setRightOpen((prev) => !prev)}
        onToggleFocusMode={handleToggleFocusMode}
      />

      {/* Toolbar — hidden in focus mode */}
      {!focusMode && (
        <EditorToolbar
          editor={editorRef.current}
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
          <EpisodeSidebar
            episodes={episodes}
            activeEpisodeId={episode.id}
            workId={work.id}
            isOpen={leftOpen}
          />
        )}

        {/* Editor area */}
        <div className="flex flex-1 justify-center overflow-y-auto">
          <div className="w-full max-w-[700px] px-8 py-6">
            <TiptapEditor
              initialContent={episode.contentJson as JSONContent | null}
              fontFamily={currentFont.css}
              fontSize={fontSize}
              lineHeight={documentSettings.lineHeight}
              textIndent={documentSettings.textIndent}
              textAlign={currentAlign}
              onUpdate={handleEditorUpdate}
              onEditorReady={handleEditorReady}
            />
          </div>
        </div>

        {/* Assistant sidebar (right) */}
        {!focusMode && (
          <AssistantSidebar
            isOpen={rightOpen}
            activeTab={rightTab}
            onTabChange={setRightTab}
          />
        )}
      </div>

      {/* Footer */}
      <EditorFooter
        charCount={charCounts.charCount}
        charCountWithSpaces={charCounts.charCountWithSpaces}
        paragraphCount={charCounts.paragraphCount}
        targetChars={DEFAULT_CHAR_TARGET}
        timerSeconds={writingTimer.elapsedSeconds}
        timerRunning={writingTimer.isRunning}
        focusMode={focusMode}
        onToggleTimer={writingTimer.toggle}
      />
    </div>
  );
}
