"use client";

import { useState, useRef, useEffect } from "react";
import { ArrowUp, ArrowDown, ArrowUpDown } from "lucide-react";
import { cn } from "@/core/utils/cn";

interface SortOption<T extends string> {
  value: T;
  label: string;
}

interface SortPillsProps<T extends string> {
  options: SortOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** When true, shows a "커스텀" indicator instead of active sort */
  customActive?: boolean;
  className?: string;
  /** Current sort direction — controls which arrow icon is shown */
  direction?: "asc" | "desc";
  /** Called when user clicks the arrow icon to toggle direction */
  onDirectionToggle?: () => void;
}

export function SortPills<T extends string>({
  options,
  value,
  onChange,
  customActive,
  className,
  direction,
  onDirectionToggle,
}: SortPillsProps<T>) {
  const ArrowIcon = direction === "asc" ? ArrowUp : direction === "desc" ? ArrowDown : ArrowUpDown;
  const canToggle = onDirectionToggle != null && !customActive;

  const pillRefs = useRef<Map<string, HTMLElement>>(new Map());
  const [slider, setSlider] = useState<{ left: number; width: number } | null>(null);

  useEffect(() => {
    const el = pillRefs.current.get(value);
    if (el) setSlider({ left: el.offsetLeft, width: el.offsetWidth });
  }, [value, customActive]);

  return (
    <div className={cn("relative flex items-center gap-1 rounded-lg border border-border bg-surface p-0.5", className)}>
      {slider && (
        <div
          className={cn(
            "absolute top-0.5 bottom-0.5 rounded-md bg-coral-light shadow-sm transition-all duration-200 ease-out",
            customActive && "opacity-30 shadow-none",
          )}
          style={{ left: slider.left, width: slider.width }}
        />
      )}
      {canToggle ? (
        <button
          type="button"
          onClick={onDirectionToggle}
          className="relative z-10 mx-0.5 shrink-0 rounded-md p-1.5 text-ink-muted transition-colors hover:bg-ink/5 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50"
          title={direction === "asc" ? "내림차순으로 변경" : "오름차순으로 변경"}
        >
          <ArrowIcon size={14} />
        </button>
      ) : (
        <ArrowUpDown size={14} className="relative z-10 mx-1.5 shrink-0 text-ink-muted" />
      )}
      {options.map((opt) => {
        const isActive = !customActive && value === opt.value;
        return (
          <button
            key={opt.value}
            ref={(el) => {
              if (el) pillRefs.current.set(opt.value, el);
              else pillRefs.current.delete(opt.value);
            }}
            type="button"
            onClick={() => onChange(opt.value)}
            className={cn(
              "relative z-10 shrink-0 rounded-md px-3 py-1.5 text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50",
              isActive ? "text-coral" : "text-ink-muted hover:text-ink",
            )}
          >
            {opt.label}
          </button>
        );
      })}
      {/* Custom tag — expands like a sidebar when DnD reorder is active */}
      <div
        className={cn(
          "overflow-hidden transition-all duration-200 ease-out",
          customActive ? "max-w-24 opacity-100" : "max-w-0 opacity-0",
        )}
      >
        <span className="ml-1 block whitespace-nowrap rounded-md bg-purple/10 px-3 py-1.5 text-sm font-medium text-purple">
          커스텀
        </span>
      </div>
    </div>
  );
}
