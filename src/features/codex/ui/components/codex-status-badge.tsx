import type { CodexStatus } from "@/core/types/codex";
import { cn } from "@/core/utils/cn";

type CodexStatusBadgeSize = "sm" | "md" | "lg";

const STATUS_SIZE_STYLES: Record<CodexStatusBadgeSize, { container: string; dot: string }> = {
  sm: { container: "px-1.5 py-0.5 text-xs", dot: "h-1.5 w-1.5" },
  md: { container: "px-2.5 py-1 text-xs", dot: "h-2 w-2" },
  lg: { container: "px-3 py-1.5 text-sm", dot: "h-2.5 w-2.5" },
};

interface CodexStatusBadgeProps {
  status: CodexStatus;
  size?: CodexStatusBadgeSize;
  className?: string;
}

export function CodexStatusBadge({ status, size = "sm", className }: CodexStatusBadgeProps) {
  const sizeStyle = STATUS_SIZE_STYLES[size];

  if (status === "confirmed") {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-md bg-success/10 font-medium text-success",
          sizeStyle.container,
          className,
        )}
      >
        <span className={cn("rounded-full bg-success", sizeStyle.dot)} />
        확정
      </span>
    );
  }

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md border border-dashed border-warning/50 bg-warning/5 font-medium text-warning",
        sizeStyle.container,
        className,
      )}
    >
      <span className={cn("rounded-full bg-warning", sizeStyle.dot)} />
      초안
    </span>
  );
}
