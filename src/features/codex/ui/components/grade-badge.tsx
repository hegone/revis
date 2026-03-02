import { cn } from "@/core/utils/cn";

const GRADE_STYLES: Record<string, { bg: string; text: string }> = {
  F: { bg: "bg-ink-muted/10", text: "text-ink-muted" },
  E: { bg: "bg-info/10", text: "text-info" },
  D: { bg: "bg-success/15", text: "text-success" },
  C: { bg: "bg-info/10", text: "text-info" },
  B: { bg: "bg-purple/10", text: "text-purple" },
  A: { bg: "bg-warning/10", text: "text-warning" },
  S: { bg: "bg-coral-light", text: "text-coral" },
  SS: { bg: "bg-warning/15", text: "text-warning" },
  SSS: { bg: "bg-coral/15", text: "text-coral-dark" },
  "?": { bg: "bg-bg-alt", text: "text-ink-muted" },
};

const DEFAULT_STYLE = { bg: "bg-bg-alt", text: "text-ink-muted" };

type GradeBadgeSize = "sm" | "md" | "lg";

const SIZE_STYLES: Record<GradeBadgeSize, string> = {
  sm: "px-1.5 py-0.5 text-xs",
  md: "px-2 py-0.5 text-sm",
  lg: "px-3 py-1 text-base",
};

interface GradeBadgeProps {
  grade: string | undefined;
  size?: GradeBadgeSize;
  className?: string;
}

export function GradeBadge({ grade, size = "sm", className }: GradeBadgeProps) {
  if (!grade) return null;

  const style = GRADE_STYLES[grade] ?? DEFAULT_STYLE;

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md font-mono font-bold",
        SIZE_STYLES[size],
        style.bg,
        style.text,
        className,
      )}
    >
      {grade}
    </span>
  );
}
