"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { formatEpisodeLabel } from "@/core/utils/episode-format";
import {
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Maximize2,
  Minimize2,
  ArrowLeft,
  ChevronLeft,
} from "lucide-react";
import type { EpisodeStatus } from "@/core/types/episode";
import type { EditorSaveState, VersionMetadata } from "@/features/editor/types";
import { SaveIndicator } from "./save-indicator";
import { StatusDropdown } from "./status-dropdown";
import { VersionHistoryDropdown } from "./version-history-dropdown";

interface EditorTitleBarProps {
  episodeNumber: number;
  episodeTitle: string | null;
  currentStatus: EpisodeStatus;
  saveState: EditorSaveState;
  lastSavedAt: Date | null;
  leftPanelOpen: boolean;
  rightPanelOpen: boolean;
  focusMode: boolean;
  versions: VersionMetadata[];
  versionsLoading: boolean;
  onTitleChange: (title: string) => void;
  onStatusChange: (status: EpisodeStatus) => void;
  onManualSave: () => void;
  onRetrySave: () => void;
  onRollback: (versionNo: number) => void;
  onLoadVersions: () => void;
  onToggleLeftPanel: () => void;
  onToggleRightPanel: () => void;
  onToggleFocusMode: () => void;
  onNavigateBack: () => void;
}

export function EditorTitleBar({
  episodeNumber,
  episodeTitle,
  currentStatus,
  saveState,
  lastSavedAt,
  leftPanelOpen,
  rightPanelOpen,
  focusMode,
  versions,
  versionsLoading,
  onTitleChange,
  onStatusChange,
  onManualSave,
  onRetrySave,
  onRollback,
  onLoadVersions,
  onToggleLeftPanel,
  onToggleRightPanel,
  onToggleFocusMode,
  onNavigateBack,
}: EditorTitleBarProps) {
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(episodeTitle ?? "");
  const titleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingTitle) {
      titleInputRef.current?.focus();
      titleInputRef.current?.select();
    }
  }, [editingTitle]);

  const commitTitle = useCallback(() => {
    setEditingTitle(false);
    const trimmed = titleDraft.trim();
    if (trimmed !== (episodeTitle ?? "")) {
      onTitleChange(trimmed);
    }
  }, [titleDraft, episodeTitle, onTitleChange]);

  function handleTitleKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Enter") {
      commitTitle();
    } else if (event.key === "Escape") {
      setTitleDraft(episodeTitle ?? "");
      setEditingTitle(false);
    }
  }

  const LeftPanelIcon = leftPanelOpen ? PanelLeftClose : PanelLeftOpen;
  const RightPanelIcon = rightPanelOpen ? PanelRightClose : PanelRightOpen;
  const FocusIcon = focusMode ? Minimize2 : Maximize2;

  return (
    <header
      className={`flex h-[60px] shrink-0 items-center gap-3 border-b border-border-light px-[18px] transition-colors duration-300 ${
        focusMode ? "bg-surface" : "bg-bg-alt"
      }`}
    >
      {/* Left section: logo + panel toggle OR back button in focus mode */}
      {!focusMode && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onNavigateBack}
            className="mr-1 flex items-center gap-0.5 text-sm text-ink-muted transition-colors hover:text-coral"
          >
            <ChevronLeft size={16} className="shrink-0" />
            <span className="hidden xl:inline">회차 목록</span>
          </button>
          <button
            type="button"
            onClick={onToggleLeftPanel}
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] transition-colors hover:bg-bg-alt ${
              leftPanelOpen
                ? "bg-coral-light text-coral"
                : "text-ink-muted hover:text-ink-light"
            }`}
            aria-label={leftPanelOpen ? "왼쪽 패널 닫기" : "왼쪽 패널 열기"}
            title={leftPanelOpen ? "회차 패널 접기" : "회차 패널 펼치기"}
          >
            <LeftPanelIcon size={19} />
          </button>
        </div>
      )}

      {focusMode && (
        <button
          type="button"
          onClick={onToggleFocusMode}
          className="mr-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] text-ink-muted transition-colors hover:bg-bg-alt hover:text-ink-light"
          aria-label="돌아가기"
        >
          <ArrowLeft size={20} />
        </button>
      )}

      {/* Divider */}
      <div className="h-[22px] w-px shrink-0 bg-border-light" />

      {/* Episode number */}
      <span className="font-mono text-sm font-semibold text-coral">
        {formatEpisodeLabel(episodeNumber)}
      </span>

      {/* Editable title */}
      {editingTitle ? (
        <input
          ref={titleInputRef}
          value={titleDraft}
          onChange={(event) => setTitleDraft(event.target.value)}
          onBlur={commitTitle}
          onKeyDown={handleTitleKeyDown}
          className="w-[225px] rounded-[6px] border-2 border-coral bg-surface px-[9px] py-[3px] text-base font-semibold text-ink outline-none"
        />
      ) : (
        <button
          type="button"
          onClick={() => {
            setTitleDraft(episodeTitle ?? "");
            setEditingTitle(true);
          }}
          className="border-b border-dashed border-border pb-[2px] text-base font-semibold"
        >
          {episodeTitle || formatEpisodeLabel(episodeNumber)}
        </button>
      )}

      {/* Status dropdown */}
      <StatusDropdown
        currentStatus={currentStatus}
        onStatusChange={onStatusChange}
      />

      {/* Spacer */}
      <div className="flex-1" />

      {/* Save indicator */}
      <SaveIndicator
        saveState={saveState}
        lastSavedAt={lastSavedAt}
        onRetry={onRetrySave}
      />

      {/* Divider */}
      <div className="h-[22px] w-px shrink-0 bg-border-light" />

      {/* Action buttons */}
      <div className="flex items-center gap-[5px]">
        <button
          type="button"
          onClick={onManualSave}
          className="rounded-[6px] px-2.5 py-[5px] text-sm font-medium text-ink-muted transition-colors hover:bg-bg-alt hover:text-ink-light"
          title="저장 ⌘S"
        >
          저장
        </button>

        <VersionHistoryDropdown
          versions={versions}
          loading={versionsLoading}
          onRollback={onRollback}
          onLoadVersions={onLoadVersions}
        />

        <button
          type="button"
          onClick={onToggleFocusMode}
          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] transition-colors hover:bg-bg-alt ${
            focusMode
              ? "bg-coral-light text-coral"
              : "text-ink-muted hover:text-ink-light"
          }`}
          aria-label={focusMode ? "집중 모드 해제" : "집중 모드"}
          title={focusMode ? "집중 모드 해제" : "집중 모드"}
        >
          <FocusIcon size={19} />
        </button>

        <button
          type="button"
          onClick={onToggleRightPanel}
          disabled={focusMode}
          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] transition-colors hover:bg-bg-alt ${
            focusMode
              ? "invisible"
              : rightPanelOpen
                ? "bg-coral-light text-coral"
                : "text-ink-muted hover:text-ink-light"
          }`}
          aria-label={rightPanelOpen ? "오른쪽 패널 닫기" : "오른쪽 패널 열기"}
          title={rightPanelOpen ? "보조 패널 접기" : "보조 패널 펼치기"}
        >
          <RightPanelIcon size={19} />
        </button>
      </div>
    </header>
  );
}
