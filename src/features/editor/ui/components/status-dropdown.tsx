"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronDown, Check } from "lucide-react";
import type { EpisodeStatus } from "@/core/types/episode";
import { EDITOR_STATUS_DISPLAY } from "@/features/editor/types";

const EPISODE_STATUSES: EpisodeStatus[] = [
  "draft",
  "reviewing",
  "proofread",
  "ready",
  "published",
];

interface StatusDropdownProps {
  currentStatus: EpisodeStatus;
  onStatusChange: (status: EpisodeStatus) => void;
}

export function StatusDropdown({
  currentStatus,
  onStatusChange,
}: StatusDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const currentDisplay = EDITOR_STATUS_DISPLAY[currentStatus];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center gap-1.5 rounded-[5px] border border-border-light bg-surface px-2.5 py-[3px] text-[10.5px] font-semibold transition-colors hover:bg-background"
        style={{ color: currentDisplay.color }}
      >
        <span
          className="h-[5px] w-[5px] shrink-0 rounded-full"
          style={{ backgroundColor: currentDisplay.color }}
        />
        {currentDisplay.label}
        <ChevronDown size={12} />
      </button>

      {open && (
        <div className="absolute left-0 top-[calc(100%+4px)] z-[120] min-w-[150px] rounded-[9px] border border-border-light bg-surface p-[3px] shadow-lg">
          {EPISODE_STATUSES.map((status) => {
            const display = EDITOR_STATUS_DISPLAY[status];
            const isActive = status === currentStatus;
            return (
              <button
                key={status}
                type="button"
                onClick={() => {
                  onStatusChange(status);
                  setOpen(false);
                }}
                className={`flex w-full items-center gap-[7px] rounded-[6px] px-[9px] py-[5px] text-left text-[11.5px] transition-colors hover:bg-bg-alt ${
                  isActive ? "font-semibold text-coral" : "text-ink-light"
                }`}
              >
                <span
                  className="h-[5px] w-[5px] shrink-0 rounded-full"
                  style={{ backgroundColor: display.color }}
                />
                {display.label}
                {isActive && <Check size={13} className="ml-auto" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
