"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { BookPlus, MessageSquare, Search } from "lucide-react";
import type { CodexEntry } from "@/core/types/codex";
import { dispatchEditorCodexEvent } from "@/core/hooks/editor-codex-events";
import { useToast } from "@/core/ui/toast";

const LazyQuickCreateModal = dynamic(
  () => import("./quick-create-modal").then((m) => ({ default: m.QuickCreateModal })),
  { ssr: false },
);

interface TextSelectionBarProps {
  workId: string;
}

interface BarPosition {
  top: number;
  left: number;
}

/**
 * Floating bar that appears on text selection in the editor area.
 * Must be rendered inside a `position: relative` scroll container (the editor area).
 * Finds its container by traversing its own parentElement (the `relative` wrapper).
 */
export function TextSelectionBar({ workId }: TextSelectionBarProps) {
  const { addToast } = useToast();
  const [selectedText, setSelectedText] = useState("");
  const [barPosition, setBarPosition] = useState<BarPosition | null>(null);
  const [showModal, setShowModal] = useState(false);
  // Preserve selected text after bar hides so the modal can use it
  const [savedText, setSavedText] = useState("");
  const barRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const interactingRef = useRef(false);

  const hideBar = useCallback(() => {
    setBarPosition(null);
    setSelectedText("");
  }, []);

  // Find the scroll container (parent with position: relative + overflow)
  const getContainer = useCallback((): HTMLElement | null => {
    return anchorRef.current?.parentElement ?? null;
  }, []);

  // Show bar on text selection within editor container
  useEffect(() => {
    function handleMouseUp(event: MouseEvent) {
      // Ignore mouseup inside the floating bar (prevents resetting picker state)
      if (barRef.current?.contains(event.target as Node)) return;

      const container = getContainer();
      if (!container) return;

      // Delay slightly so selection finalizes
      requestAnimationFrame(() => {
        const selection = window.getSelection();
        if (!selection || selection.isCollapsed) return;

        const text = selection.toString().trim();
        if (text.length < 2 || text.length > 30) return;

        // Verify selection is within the container
        const anchorNode = selection.anchorNode;
        if (!anchorNode || !container.contains(anchorNode)) return;

        const range = selection.getRangeAt(0);
        const rangeRect = range.getBoundingClientRect();
        const containerRect = container.getBoundingClientRect();

        // Position bar above the selection, centered
        const top = rangeRect.top - containerRect.top + container.scrollTop - 44;
        const left = rangeRect.left - containerRect.left + rangeRect.width / 2;

        // Clamp to container bounds
        const clampedTop = Math.max(4, top);
        const clampedLeft = Math.max(60, Math.min(left, containerRect.width - 60));

        setBarPosition({ top: clampedTop, left: clampedLeft });
        setSelectedText(text);
      });
    }

    document.addEventListener("mouseup", handleMouseUp);
    return () => document.removeEventListener("mouseup", handleMouseUp);
  }, [getContainer]);

  // Hide on outside click or selection clear
  useEffect(() => {
    if (!barPosition) return;

    function handleOutsideClick(event: MouseEvent) {
      if (barRef.current?.contains(event.target as Node)) return;
      const selection = window.getSelection();
      if (selection && !selection.isCollapsed && selection.toString().trim().length >= 2) return;
      hideBar();
    }

    function handleSelectionChange() {
      // Ignore selection collapse caused by clicking within the bar itself
      if (interactingRef.current) return;
      const selection = window.getSelection();
      if (!selection || selection.isCollapsed) {
        hideBar();
      }
    }

    // Delay listener to avoid catching the mouseup that created the bar
    const timer = setTimeout(() => {
      document.addEventListener("mousedown", handleOutsideClick);
      document.addEventListener("selectionchange", handleSelectionChange);
    }, 50);

    return () => {
      clearTimeout(timer);
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("selectionchange", handleSelectionChange);
    };
  }, [barPosition, hideBar]);

  // Hide on Escape
  useEffect(() => {
    if (!barPosition) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") hideBar();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [barPosition, hideBar]);

  const handleOpenCreateModal = useCallback(() => {
    if (!selectedText) return;
    setSavedText(selectedText);
    setShowModal(true);
    hideBar();
  }, [selectedText, hideBar]);

  const handleModalCreated = useCallback(
    (entry: CodexEntry) => {
      // Ensure codex sidebar is visible before dispatching open event
      dispatchEditorCodexEvent("ensureVisible");
      requestAnimationFrame(() => {
        dispatchEditorCodexEvent("openEntry", { entryId: entry.id });
      });
      addToast(`"${entry.name}" 설정이 등록되었습니다.`);
    },
    [addToast],
  );

  const handleModalClose = useCallback(() => {
    setShowModal(false);
  }, []);

  const handleSearch = useCallback(() => {
    if (!selectedText) return;
    // Ensure codex sidebar is visible before dispatching search events
    dispatchEditorCodexEvent("ensureVisible");
    requestAnimationFrame(() => {
      dispatchEditorCodexEvent("searchText", { text: selectedText });
      dispatchEditorCodexEvent("searchFocus");
    });
    hideBar();
  }, [selectedText, hideBar]);

  const handleMemo = useCallback(() => {
    addToast("메모 기능은 준비 중입니다.");
    hideBar();
  }, [addToast, hideBar]);

  return (
    <>
      {/* Hidden anchor to find container */}
      <div ref={anchorRef} className="hidden" />

      {barPosition && selectedText && (
        <div
          ref={barRef}
          className="absolute z-50"
          style={{
            top: barPosition.top,
            left: barPosition.left,
            transform: "translateX(-50%)",
          }}
          onMouseDown={() => { interactingRef.current = true; }}
          onMouseUp={() => { requestAnimationFrame(() => { interactingRef.current = false; }); }}
        >
          {/* Main floating bar */}
          <div className="fbar">
            <button
              type="button"
              onClick={handleOpenCreateModal}
            >
              <BookPlus size={13} className="mr-1 inline-block" />
              설정 등록
            </button>
            <div className="h-4 w-px bg-white/20" />
            <button type="button" onClick={handleMemo}>
              <MessageSquare size={13} className="mr-1 inline-block" />
              메모
            </button>
            <div className="h-4 w-px bg-white/20" />
            <button type="button" onClick={handleSearch}>
              <Search size={13} className="mr-1 inline-block" />
              검색
            </button>
          </div>
        </div>
      )}

      {/* Kept mounted to preserve availableEntries cache across open/close */}
      <LazyQuickCreateModal
        open={showModal}
        onClose={handleModalClose}
        workId={workId}
        initialName={savedText}
        onCreated={handleModalCreated}
        editorCentered
      />
    </>
  );
}
