"use client";

import { useState, useCallback } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/core/utils/cn";

interface CollapsibleSectionProps {
  title: string;
  sectionKey: string;
  storagePrefix?: string;
  defaultOpen?: boolean;
  count?: number;
  children: React.ReactNode;
}

function getStorageKey(
  prefix: string | undefined,
  sectionKey: string,
): string {
  return `codex-section-${prefix ?? "global"}-${sectionKey}`;
}

export function CollapsibleSection({
  title,
  sectionKey,
  storagePrefix,
  defaultOpen = true,
  count,
  children,
}: CollapsibleSectionProps) {
  const [open, setOpen] = useState(() => {
    if (typeof window === "undefined") return defaultOpen;
    const stored = localStorage.getItem(
      getStorageKey(storagePrefix, sectionKey),
    );
    return stored !== null ? stored === "true" : defaultOpen;
  });

  const toggle = useCallback(() => {
    setOpen((prev) => {
      const next = !prev;
      localStorage.setItem(
        getStorageKey(storagePrefix, sectionKey),
        String(next),
      );
      return next;
    });
  }, [storagePrefix, sectionKey]);

  return (
    <div className="mb-5">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="mb-2 flex w-full items-center gap-1.5 text-left transition-colors duration-150 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:rounded-md"
      >
        <ChevronRight
          size={14}
          className={cn(
            "shrink-0 text-ink-muted transition-transform duration-150",
            open && "rotate-90",
          )}
        />
        <span className="font-mono text-[11px] font-medium uppercase tracking-[2.5px] text-ink-muted">
          {title}
        </span>
        {count !== undefined && (
          <span className="ml-1 text-[10px] text-ink-muted">({count})</span>
        )}
      </button>
      <div
        hidden={!open}
        className={cn(
          "overflow-hidden transition-all duration-200",
          open ? "max-h-[5000px] opacity-100" : "max-h-0 opacity-0",
        )}
      >
        {children}
      </div>
    </div>
  );
}
