"use client";

import { cn } from "@/core/utils/cn";

interface ChipOption {
  value: string;
  label: string;
  color?: string;
  dotColor?: string;
}

interface ChipGroupProps {
  options: ChipOption[];
  value: string;
  onChange: (value: string) => void;
  columns?: number;
  className?: string;
}

export function ChipGroup({ options, value, onChange, columns = 4, className }: ChipGroupProps) {
  return (
    <div
      className={cn("grid gap-2", className)}
      style={{ gridTemplateColumns: `repeat(${columns}, 1fr)` }}
    >
      {options.map((option) => {
        const selected = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-md border px-2 py-2.5 text-sm font-normal transition-all",
              selected
                ? "border-coral bg-coral-light font-semibold text-coral"
                : "border-border bg-surface text-ink-light hover:bg-bg-alt",
            )}
          >
            {option.dotColor && (
              <span
                className="inline-block h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: option.dotColor }}
              />
            )}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
