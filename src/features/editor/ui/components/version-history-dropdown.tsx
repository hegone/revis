"use client";

import { useCallback, useState, useRef } from "react";
import { Clock, X, Loader2 } from "lucide-react";
import { useClickOutside } from "@/core/hooks/use-click-outside";
import type { VersionMetadata } from "@/features/editor/types";
import { VERSION_TRIGGER_DISPLAY } from "@/features/editor/types";

interface VersionHistoryDropdownProps {
  versions: VersionMetadata[];
  loading: boolean;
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
  loading,
  onRollback,
  onLoadVersions,
}: VersionHistoryDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const closeDropdown = useCallback(() => setOpen(false), []);
  useClickOutside(containerRef, closeDropdown, open);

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
        className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] border-none transition-colors hover:bg-bg-alt ${
          open
            ? "bg-coral-light text-coral"
            : "bg-transparent text-ink-muted hover:text-ink-light"
        }`}
        aria-label="버전 이력"
      >
        <Clock size={19} />
      </button>

      {open && (
        <div className="absolute right-0 top-[calc(100%+4px)] z-[120] w-[313px] rounded-[11px] border border-border-light bg-surface shadow-lg">
          <div className="flex items-center justify-between border-b border-border-light px-[15px] py-3">
            <span className="text-[15px] font-semibold">버전 이력</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-[9px] text-ink-muted transition-colors hover:bg-bg-alt hover:text-ink-light"
              aria-label="닫기"
            >
              <X size={16} />
            </button>
          </div>

          <div className="max-h-[325px] overflow-auto">
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2
                  size={20}
                  className="animate-spin"
                  style={{ color: "var(--ink-muted)" }}
                />
              </div>
            ) : versions.length === 0 ? (
              <div className="px-[15px] py-6 text-center text-sm text-ink-muted">
                아직 저장된 버전이 없습니다.
              </div>
            ) : (
              versions.map((version) => {
                const triggerDisplay = VERSION_TRIGGER_DISPLAY[version.trigger] ?? {
                  label: version.trigger,
                  color: "var(--ink-muted)",
                };
                return (
                  <button
                    key={version.versionNo}
                    type="button"
                    onClick={() => handleRollback(version.versionNo)}
                    className="flex w-full items-center gap-2 px-[15px] py-[9px] text-left text-sm text-ink-light transition-colors hover:bg-bg-alt"
                  >
                    <span className="min-w-[28px] font-mono text-sm font-semibold">
                      v{version.versionNo}
                    </span>
                    <span
                      className="inline-flex items-center rounded-[6px] px-[9px] py-[3px] text-[13px] font-semibold leading-4"
                      style={{
                        color: triggerDisplay.color,
                        backgroundColor: `color-mix(in srgb, ${triggerDisplay.color} 8%, transparent)`,
                      }}
                    >
                      {triggerDisplay.label}
                    </span>
                    <span className="ml-auto font-mono text-[13px] text-ink-muted">
                      {version.charCount.toLocaleString()}자 ·{" "}
                      {formatTimestamp(version.createdAt)}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {!loading && versions.length > 0 && (
            <div className="border-t border-border-light px-[15px] py-[9px] text-[13px] text-ink-muted">
              클릭하면 롤백해요.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
