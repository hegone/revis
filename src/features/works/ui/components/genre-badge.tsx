interface GenreBadgeProps {
  label: string;
  color: string;
}

export function GenreBadge({ label, color }: GenreBadgeProps) {
  return (
    <span
      className="inline-flex items-center whitespace-nowrap rounded-[8px] px-2.5 py-1 text-xs font-semibold"
      style={{ color, backgroundColor: `${color}1A` }}
    >
      {label}
    </span>
  );
}

