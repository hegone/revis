import type { CodexEntry } from "@/core/types/codex";

/**
 * Checks whether a codex entry overlaps with a given episode range.
 * Returns true when no range filter is active (both from/to are null).
 */
export function isInEpRange(
  entry: CodexEntry,
  epRange: { from: number | null; to: number | null },
): boolean {
  if (epRange.from === null && epRange.to === null) return true;
  const entryFirst = entry.firstEpisode ?? 1;
  const entryLast = entry.lastEpisode ?? Infinity;
  const rangeFrom = epRange.from ?? 1;
  const rangeTo = epRange.to ?? Infinity;
  return entryFirst <= rangeTo && entryLast >= rangeFrom;
}
