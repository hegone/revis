interface PlatformBadgeProps {
  label: string;
}

export function PlatformBadge({ label }: PlatformBadgeProps) {
  return (
    <span className="inline-flex items-center whitespace-nowrap rounded-[8px] bg-bg-alt px-2.5 py-1 text-xs font-semibold text-ink-muted">
      {label}
    </span>
  );
}

