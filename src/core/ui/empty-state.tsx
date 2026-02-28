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
    <div className={cn("flex flex-col items-center py-16 text-center", className)}>
      {icon && <div className="mb-3 text-ink-muted opacity-40">{icon}</div>}
      <p className="mb-1.5 text-sm font-medium text-ink-light">{title}</p>
      <p className="text-sm font-light leading-relaxed text-ink-muted">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
