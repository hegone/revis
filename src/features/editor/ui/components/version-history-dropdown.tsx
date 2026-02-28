"use client";

import { useState, useRef, useEffect } from "react";
import { Clock, X } from "lucide-react";
import type { VersionMetadata } from "@/features/editor/types";
import { VERSION_TRIGGER_DISPLAY } from "@/features/editor/types";

interface VersionHistoryDropdownProps {
  versions: VersionMetadata[];
  onRollback: (versionNo: number) => void;
  onLoadVersions: () => void;
}

function formatTimestamp(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString("ko-KR", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function VersionHistoryDropdown({
  versions,
  onRollback,
  onLoadVersions,
}: VersionHistoryDropdownProps) {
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

  function handleToggle() {
    const willOpen = !open;
    setOpen(willOpen);
    if (willOpen) onLoadVersions();
  }

  function handleRollback(versionNo: number) {
    onRollback(versionNo);
    setOpen(false);
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={handleToggle}
        className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] border-none transition-colors hover:bg-bg-alt ${
          open
            ? "bg-coral-light text-coral"
            : "bg-transparent text-ink-muted hover:text-ink-light"
        }`}
        aria-label="버전 이력"
      >
        <Clock size={15} />
      </button>

      {open && (
        <div className="absolute right-0 top-[calc(100%+4px)] z-[120] w-[250px] rounded-[9px] border border-border-light bg-surface shadow-lg">
          <div className="flex items-center justify-between border-b border-border-light px-3 py-2.5">
            <span className="text-xs font-semibold">버전 이력</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex h-[22px] w-[22px] items-center justify-center rounded-[7px] text-ink-muted transition-colors hover:bg-bg-alt hover:text-ink-light"
              aria-label="닫기"
            >
              <X size={13} />
            </button>
          </div>

          <div className="max-h-[260px] overflow-auto">
            {versions.map((version) => {
              const triggerDisplay = VERSION_TRIGGER_DISPLAY[version.trigger] ?? {
                label: version.trigger,
                color: "var(--ink-muted)",
              };
              return (
                <button
                  key={version.versionNo}
                  type="button"
                  onClick={() => handleRollback(version.versionNo)}
                  className="flex w-full items-center gap-1.5 px-3 py-[7px] text-left text-[11.5px] text-ink-light transition-colors hover:bg-bg-alt"
                >
                  <span className="min-w-[22px] font-mono text-[11px] font-semibold">
                    v{version.versionNo}
                  </span>
                  <span
                    className="inline-flex items-center rounded-[5px] px-[7px] py-[2px] text-[10px] font-semibold leading-4"
                    style={{
                      color: triggerDisplay.color,
                      backgroundColor: `color-mix(in srgb, ${triggerDisplay.color} 8%, transparent)`,
                    }}
                  >
                    {triggerDisplay.label}
                  </span>
                  <span className="ml-auto font-mono text-[10px] text-ink-muted">
                    {version.charCount.toLocaleString()}자 ·{" "}
                    {formatTimestamp(version.createdAt)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="border-t border-border-light px-3 py-[7px] text-[10px] text-ink-muted">
            클릭하면 롤백해요.
          </div>
        </div>
      )}
    </div>
  );
}
