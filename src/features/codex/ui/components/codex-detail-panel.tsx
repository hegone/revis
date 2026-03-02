"use client";

import { useEffect, useCallback, useRef } from "react";
import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/core/ui/button";
import { cn } from "@/core/utils/cn";

interface CodexDetailPanelProps {
  open: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  children: React.ReactNode;
}

export function CodexDetailPanel({
  open,
  onClose,
  onEdit,
  onDelete,
  children,
}: CodexDetailPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    },
    [onClose],
  );

  useEffect(() => {
    if (!open) return;
    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [open, handleKeyDown]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-ink/10 backdrop-blur-sm animate-fade-in"
        onClick={onClose}
      />

      {/* Panel */}
      <div
        ref={panelRef}
        className={cn(
          "relative z-10 flex h-full w-full max-w-[560px] flex-col bg-surface shadow-lg",
          "animate-slide-in-right",
        )}
        role="dialog"
        aria-modal="true"
        aria-label="상세 패널"
      >
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <Button variant="ghost" size="sm" onClick={onClose} className="gap-1">
            <ArrowLeft size={16} />
            뒤로
          </Button>
          <div className="flex gap-1">
            <Button variant="ghost" size="icon" onClick={onEdit}>
              <Pencil size={16} />
            </Button>
            <Button variant="ghost" size="icon" onClick={onDelete} className="text-error hover:bg-error/10">
              <Trash2 size={16} />
            </Button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {children}
        </div>
      </div>
    </div>
  );
}
