import { cn } from "@/core/utils/cn";

const GRADE_STYLES: Record<string, { bg: string; text: string }> = {
  F: { bg: "bg-ink-muted/10", text: "text-ink-muted" },
  E: { bg: "bg-info/10", text: "text-info" },
  D: { bg: "bg-info/15", text: "text-info" },
  C: { bg: "bg-success/10", text: "text-success" },
  B: { bg: "bg-warning/10", text: "text-warning" },
  A: { bg: "bg-purple/10", text: "text-purple" },
  S: { bg: "bg-coral-light", text: "text-coral" },
  SS: { bg: "bg-coral-light", text: "text-coral-dark" },
  SSS: { bg: "bg-coral-light", text: "text-coral-dark" },
  "?": { bg: "bg-bg-alt", text: "text-ink-muted" },
};

const DEFAULT_STYLE = { bg: "bg-bg-alt", text: "text-ink-muted" };

interface GradeBadgeProps {
  grade: string | undefined;
  className?: string;
}

export function GradeBadge({ grade, className }: GradeBadgeProps) {
  if (!grade) return null;

  const style = GRADE_STYLES[grade] ?? DEFAULT_STYLE;

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-1.5 py-0.5 font-mono text-xs font-bold",
        style.bg,
        style.text,
        className,
      )}
    >
      {grade}
    </span>
  );
}
