interface DetailSectionProps {
  title: string;
  children: React.ReactNode;
}

export function DetailSection({ title, children }: DetailSectionProps) {
  return (
    <div className="mb-5">
      <h3 className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-[2.5px] text-ink-muted">
        {title}
      </h3>
      {children}
    </div>
  );
}
