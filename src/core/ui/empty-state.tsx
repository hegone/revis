import { cn } from "@/core/utils/cn";

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center py-20 text-center", className)}>
      {icon && (
        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-bg-alt text-ink-muted">
          {icon}
        </div>
      )}
      <p className="mb-1.5 text-base font-semibold text-ink">{title}</p>
      <p className="max-w-sm mx-auto text-sm font-light leading-relaxed text-ink-muted">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
