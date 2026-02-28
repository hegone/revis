"use client";

import { useCallback, useState, useRef } from "react";
import { ChevronDown, Check } from "lucide-react";
import type { EpisodeStatus } from "@/core/types/episode";
import { episodeStatusSchema } from "@/core/types/episode";
import { useClickOutside } from "@/core/hooks/use-click-outside";
import { EDITOR_STATUS_DISPLAY } from "@/features/editor/types";

const EPISODE_STATUSES = episodeStatusSchema.options;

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
  const closeDropdown = useCallback(() => setOpen(false), []);
  useClickOutside(containerRef, closeDropdown, open);

  const currentDisplay = EDITOR_STATUS_DISPLAY[currentStatus];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center gap-2 rounded-[6px] border border-border-light bg-surface px-3 py-1 text-[13px] font-semibold transition-colors hover:bg-background"
        style={{ color: currentDisplay.color }}
      >
        <span
          className="h-[6px] w-[6px] shrink-0 rounded-full"
          style={{ backgroundColor: currentDisplay.color }}
        />
        {currentDisplay.label}
        <ChevronDown size={15} />
      </button>

      {open && (
        <div className="absolute left-0 top-[calc(100%+4px)] z-[120] min-w-[188px] rounded-[11px] border border-border-light bg-surface p-1 shadow-lg">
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
                className={`flex w-full items-center gap-[9px] rounded-[8px] px-[11px] py-[6px] text-left text-sm transition-colors hover:bg-bg-alt ${
                  isActive ? "font-semibold text-coral" : "text-ink-light"
                }`}
              >
                <span
                  className="h-[6px] w-[6px] shrink-0 rounded-full"
                  style={{ backgroundColor: display.color }}
                />
                {display.label}
                {isActive && <Check size={16} className="ml-auto" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
