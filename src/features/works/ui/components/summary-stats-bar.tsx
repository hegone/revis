interface StatCardProps {
  value: string;
  label: string;
}

function StatCard({ value, label }: StatCardProps) {
  return (
    <div className="rounded-xl border border-border-light bg-surface px-4 py-3">
      <p className="font-mono text-xl font-bold text-ink">{value}</p>
      <p className="mt-0.5 text-xs text-ink-muted">{label}</p>
    </div>
  );
}

interface SummaryStatsBarProps {
  workCount: number;
  totalEpisodes: number;
  totalChars: number;
  todayChars: number;
}

export function SummaryStatsBar({
  workCount,
  totalEpisodes,
  totalChars,
  todayChars,
}: SummaryStatsBarProps) {
  const formattedChars = totalChars >= 10000
    ? `${(totalChars / 10000).toFixed(1)}만`
    : totalChars.toLocaleString();

  const formattedTodayChars = todayChars.toLocaleString();

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <StatCard value={String(workCount)} label="작품" />
      <StatCard value={String(totalEpisodes)} label="총 회차" />
      <StatCard value={formattedChars} label="총 글자" />
      <StatCard value={formattedTodayChars} label="오늘 쓴 글자" />
    </div>
  );
}
