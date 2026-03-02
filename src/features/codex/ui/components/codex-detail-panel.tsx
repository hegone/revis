"use client";

import { useEffect, useCallback } from "react";
import { ArrowLeft, X, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/core/ui/button";
import { cn } from "@/core/utils/cn";

interface CodexDetailPanelProps {
  mode: "sidebar" | "overlay";
  open: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  /** Panel width in px (only used in sidebar mode) */
  width?: number;
  /** Whether the resize handle is being dragged */
  isResizing?: boolean;
  children: React.ReactNode;
}

function TopBar({
  mode,
  onClose,
  onEdit,
  onDelete,
}: Pick<CodexDetailPanelProps, "mode" | "onClose" | "onEdit" | "onDelete">) {
  return (
    <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3 shadow-sm">
      <Button variant="ghost" size="sm" onClick={onClose} className="gap-1">
        {mode === "overlay" ? <ArrowLeft size={16} /> : <X size={16} />}
        {mode === "overlay" ? "뒤로" : "닫기"}
      </Button>
      <div className="flex gap-1">
        <Button variant="ghost" size="icon" onClick={onEdit} aria-label="설정 편집">
          <Pencil size={16} />
        </Button>
        <Button variant="ghost" size="icon" onClick={onDelete} aria-label="설정 삭제" className="text-error hover:bg-error/10">
          <Trash2 size={16} />
        </Button>
      </div>
    </div>
  );
}

export function CodexDetailPanel({
  mode,
  open,
  onClose,
  onEdit,
  onDelete,
  width = 420,
  isResizing = false,
  children,
}: CodexDetailPanelProps) {
  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    },
    [onClose],
  );

  // Overlay mode: lock body scroll + listen for Escape
  useEffect(() => {
    if (mode !== "overlay" || !open) return;
    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [mode, open, handleKeyDown]);

  // Sidebar mode: listen for Escape (no body scroll lock)
  useEffect(() => {
    if (mode !== "sidebar" || !open) return;
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [mode, open, handleKeyDown]);

  // --- Sidebar mode ---
  if (mode === "sidebar") {
    return (
      <aside
        className={cn(
          "hidden shrink-0 flex-col overflow-hidden border-l border-border bg-surface lg:flex",
          isResizing ? "duration-0" : "transition-[width] duration-200 ease-out",
        )}
        style={{ width: open ? width : 0 }}
        role="complementary"
        aria-label="상세 패널"
      >
        <div
          className="flex min-h-0 flex-1 flex-col overscroll-contain"
          style={{ width, minWidth: width }}
        >
          {open && (
            <>
              <TopBar mode="sidebar" onClose={onClose} onEdit={onEdit} onDelete={onDelete} />
              <div className="flex-1 overflow-y-auto px-5 py-4">
                {children}
              </div>
            </>
          )}
        </div>
      </aside>
    );
  }

  // --- Overlay mode ---
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end lg:hidden">
      {/* Backdrop — click-to-dismiss only; keyboard users dismiss via Escape */}
      <div
        className="absolute inset-0 bg-ink/10 backdrop-blur-sm animate-fade-in"
        onClick={onClose}
      />

      {/* Panel */}
      <div
        className={cn(
          "relative z-10 flex h-full w-full max-w-[560px] flex-col bg-surface shadow-lg",
          "animate-slide-in-right overscroll-contain",
        )}
        role="dialog"
        aria-modal="true"
        aria-label="상세 패널"
      >
        <TopBar mode="overlay" onClose={onClose} onEdit={onEdit} onDelete={onDelete} />
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {children}
        </div>
      </div>
    </div>
  );
}
