export function formatEpisodeLabel(episode: number): string {
  return episode === 0 ? "프롤로그" : `${episode}화`;
}

export function formatEpisodeRange(
  first: number | null,
  last: number | null,
  options?: { compact?: boolean },
): string | null {
  if (first === null && last === null) return null;
  const sep = options?.compact ? "–" : " – ";
  if (first !== null && last !== null)
    return `${formatEpisodeLabel(first)}${sep}${formatEpisodeLabel(last)}`;
  if (first !== null) return `${formatEpisodeLabel(first)}~`;
  return `~${formatEpisodeLabel(last!)}`;
}
