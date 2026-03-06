"use client";

import type { CSSProperties, Dispatch, ReactNode, SetStateAction } from "react";
import dynamic from "next/dynamic";
import type { Editor } from "@tiptap/react";
import type { JSONContent } from "@tiptap/react";
import type { Episode, EpisodeStatus, EpisodeSummary } from "@/core/types/episode";
import type { EditorDocumentSettings, VersionMetadata } from "@/features/editor/types";
import { EditorFooter } from "@/features/editor/ui/components/editor-footer";
import { EditorTitleBar } from "@/features/editor/ui/components/editor-title-bar";
import { EditorToolbar } from "@/features/editor/ui/components/editor-toolbar";
import { TiptapEditor } from "@/features/editor/ui/components/tiptap-editor";
import { ResizeHandle } from "@/core/ui/resize-handle";
import type { useResizable } from "@/core/hooks/use-resizable";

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

export type PendingNavTarget =
  | { type: "back" }
  | { type: "episode"; episodeId: string };

interface EditorCharCounts {
  charCount: number;
  charCountWithSpaces: number;
  paragraphCount: number;
}

interface EditorLayoutState {
  leftOpen: boolean;
  rightOpen: boolean;
  focusMode: boolean;
  rightTab: "codex" | "contradiction" | "foreshadow";
  leftResize: ReturnType<typeof useResizable>;
  rightResize: ReturnType<typeof useResizable>;
}

interface EditorTransitionState {
  creatingEpisode: boolean;
  isSwitchingEpisode: boolean;
  pendingNavTarget: PendingNavTarget | null;
  setPendingNavTarget: Dispatch<SetStateAction<PendingNavTarget | null>>;
}

interface EditorSaveState {
  versions: VersionMetadata[];
  versionsLoading: boolean;
  saveState: "idle" | "dirty" | "saving" | "saved" | "error";
  lastSavedAt: Date | null;
}

interface EditorDisplayState {
  fontId: string;
  fontSize: number;
  currentFontCss: string;
  documentSettings: EditorDocumentSettings;
  targetChars: number;
  charCounts: EditorCharCounts;
  proofreadState: "idle" | "requesting";
  proofreadWarningMessage: string | null;
}

interface EditorActionHandlers {
  onTitleChange: (title: string) => Promise<void>;
  onStatusChange: (status: EpisodeStatus) => Promise<void>;
  onToggleLeftPanel: () => void;
  onToggleRightPanel: () => void;
  onToggleFocusMode: () => void;
  onNavigateBack: () => void;
  onCreateEpisode: () => Promise<void>;
  onRenameEpisode: (episodeId: string, title: string) => Promise<void>;
  onDeleteEpisode: (episodeId: string) => Promise<void>;
  onReorderEpisodes: (episodeIds: string[]) => Promise<void>;
  onEpisodeClick: (episodeId: string) => void;
  onEditorUpdate: (editor: Editor) => void;
  onEditorReady: (editor: Editor) => void;
  onRightTabChange: (tab: "codex" | "contradiction" | "foreshadow") => void;
}

interface EditorSaveHandlers {
  onManualSave: () => void;
  onRetrySave: () => void;
  onRollback: (versionNo: number) => Promise<void>;
  onLoadVersions: () => Promise<void>;
  onSaveAndLeave: () => Promise<void>;
}

interface EditorDisplayHandlers {
  onFontChange: (fontId: string) => void;
  onFontSizeChange: (size: number) => void;
  onDocumentSettingsChange: (settings: EditorDocumentSettings) => void;
  onExportTxt: () => void;
  onTargetChange: (target: number) => void;
  onRequestProofread: () => Promise<void>;
}

interface EditorPagePresentationProps {
  workId: string;
  episode: Episode;
  episodeTitle: string | null;
  currentStatus: EpisodeStatus;
  editorInstance: Editor | null;
  sidebarEpisodes: EpisodeSummary[];
  layout: EditorLayoutState;
  transitions: EditorTransitionState;
  saveState: EditorSaveState;
  display: EditorDisplayState;
  actions: EditorActionHandlers;
  saveActions: EditorSaveHandlers;
  displayActions: EditorDisplayHandlers;
  textSelectionBar?: ReactNode;
  codexSidebar?: ReactNode;
}

/**
 * Renders the full editor page layout while receiving orchestration state/callbacks from the container.
 */
export function EditorPagePresentation({
  workId,
  episode,
  episodeTitle,
  currentStatus,
  editorInstance,
  sidebarEpisodes,
  layout,
  transitions,
  saveState,
  display,
  actions,
  saveActions,
  displayActions,
  textSelectionBar,
  codexSidebar,
}: EditorPagePresentationProps) {
  const {
    leftOpen,
    rightOpen,
    focusMode,
    rightTab,
    leftResize,
    rightResize,
  } = layout;
  const {
    creatingEpisode,
    isSwitchingEpisode,
    pendingNavTarget,
    setPendingNavTarget,
  } = transitions;
  const { versions, versionsLoading, saveState: saveStatus, lastSavedAt } = saveState;
  const {
    fontId,
    fontSize,
    currentFontCss,
    documentSettings,
    targetChars,
    charCounts,
    proofreadState,
    proofreadWarningMessage,
  } = display;
  const {
    onTitleChange,
    onStatusChange,
    onToggleLeftPanel,
    onToggleRightPanel,
    onToggleFocusMode,
    onNavigateBack,
    onCreateEpisode,
    onRenameEpisode,
    onDeleteEpisode,
    onReorderEpisodes,
    onEpisodeClick,
    onEditorUpdate,
    onEditorReady,
    onRightTabChange,
  } = actions;
  const { onManualSave, onRetrySave, onRollback, onLoadVersions, onSaveAndLeave } = saveActions;
  const {
    onFontChange,
    onFontSizeChange,
    onDocumentSettingsChange,
    onExportTxt,
    onTargetChange,
    onRequestProofread,
  } = displayActions;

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
        saveState={saveStatus}
        lastSavedAt={lastSavedAt}
        leftPanelOpen={leftOpen}
        rightPanelOpen={rightOpen}
        focusMode={focusMode}
        versions={versions}
        versionsLoading={versionsLoading}
        onTitleChange={onTitleChange}
        onStatusChange={onStatusChange}
        onManualSave={onManualSave}
        onRetrySave={onRetrySave}
        onRollback={onRollback}
        onLoadVersions={onLoadVersions}
        onToggleLeftPanel={onToggleLeftPanel}
        onToggleRightPanel={onToggleRightPanel}
        onToggleFocusMode={onToggleFocusMode}
        onNavigateBack={onNavigateBack}
      />

      {/* Toolbar — hidden in focus mode */}
      {!focusMode && (
        <EditorToolbar
          editor={editorInstance}
          fontId={fontId}
          fontSize={fontSize}
          documentSettings={documentSettings}
          proofreadState={proofreadState}
          proofreadWarningMessage={proofreadWarningMessage}
          onFontChange={onFontChange}
          onFontSizeChange={onFontSizeChange}
          onDocumentSettingsChange={onDocumentSettingsChange}
          onExportTxt={onExportTxt}
          onRequestProofread={() => {
            void onRequestProofread();
          }}
        />
      )}

      {/* Main content area: left sidebar + editor + right sidebar */}
      <div
        className="flex flex-1 overflow-hidden"
        style={{
          "--modal-offset-left": `${!focusMode && leftOpen ? leftResize.width + 5 : 0}px`,
          "--modal-offset-right": `${!focusMode && rightOpen ? rightResize.width + 5 : 0}px`,
        } as CSSProperties}
      >
        {/* Episode sidebar (left) */}
        <LazyEpisodeSidebar
          episodes={sidebarEpisodes}
          activeEpisodeId={episode.id}
          workId={workId}
          isOpen={!focusMode && leftOpen}
          width={leftResize.width}
          isResizing={leftResize.isDragging}
          onCreateEpisode={onCreateEpisode}
          onRenameEpisode={onRenameEpisode}
          onDeleteEpisode={onDeleteEpisode}
          onReorderEpisodes={onReorderEpisodes}
          onEpisodeClick={onEpisodeClick}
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
          className={`relative flex flex-1 justify-center overflow-y-auto transition-opacity duration-150${documentSettings.smoothScroll ? " smooth-scroll" : ""}${isSwitchingEpisode ? " pointer-events-none opacity-40" : ""}`}
        >
          <div className="w-full max-w-[875px] px-10 py-8">
            <TiptapEditor
              initialContent={episode.contentJson as JSONContent | null}
              fontFamily={currentFontCss}
              fontSize={fontSize}
              lineHeight={documentSettings.lineHeight}
              textIndent={documentSettings.textIndent}
              paragraphSpacing={documentSettings.paragraphSpacing}
              smartQuotes={documentSettings.smartQuotes}
              autoIndent={documentSettings.autoIndent}
              showParagraphMarks={documentSettings.showParagraphMarks}
              textAlign="left"
              onUpdate={onEditorUpdate}
              onEditorReady={onEditorReady}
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
          onTabChange={onRightTabChange}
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
                onClick={onSaveAndLeave}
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
                onClick={onSaveAndLeave}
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
        onTargetChange={onTargetChange}
      />
    </div>
  );
}
