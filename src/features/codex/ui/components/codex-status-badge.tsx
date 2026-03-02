import type { CodexStatus } from "@/core/types/codex";
import { cn } from "@/core/utils/cn";

interface CodexStatusBadgeProps {
  status: CodexStatus;
  className?: string;
}

export function CodexStatusBadge({ status, className }: CodexStatusBadgeProps) {
  if (status === "confirmed") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-md bg-success/10 px-1.5 py-0.5 text-xs font-medium text-success",
          className,
        )}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-success" />
        확정
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border border-dashed border-warning/50 bg-warning/5 px-1.5 py-0.5 text-xs font-medium text-warning",
        className,
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-warning" />
      초안
    </span>
  );
}
