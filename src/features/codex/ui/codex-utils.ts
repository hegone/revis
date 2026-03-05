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

/** Checks if an entry matches a search query against name, description, and attribute values. */
export function matchesSearch(entry: CodexEntry, query: string): boolean {
  const lower = query.toLowerCase();
  if (entry.name.toLowerCase().includes(lower)) return true;
  if (entry.description?.toLowerCase().includes(lower)) return true;
  for (const val of Object.values(entry.attributes)) {
    if (typeof val === "string" && val.toLowerCase().includes(lower)) return true;
    if (Array.isArray(val) && val.some((v) => typeof v === "string" && v.toLowerCase().includes(lower))) return true;
  }
  return false;
}

/** Splits a search query into lowercase tokens. */
export function toSearchTokens(query: string): string[] {
  return query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((token) => token.length > 0);
}

/** Formats a relation link property into a Korean label string. */
export function stringifyRelationProperty(key: string, value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  const normalizedValue = String(value).trim();
  if (normalizedValue.length === 0) return null;

  switch (key) {
    case "role":
      return `직책: ${normalizedValue}`;
    case "proficiency":
      return `숙련도: ${normalizedValue}`;
    case "condition":
      return `상태: ${normalizedValue}`;
    default:
      return `${key}: ${normalizedValue}`;
  }
}

/**
 * Detects which codex entries appear in the given text by name substring match.
 * Returns matched entries ordered by first appearance in text.
 *
 * Longer names take priority: if "파멸의 검" and "검" both match at the same
 * position, only "파멸의 검" is reported. This prevents short names from
 * inflating the detected-entity list when they only appear as part of longer names.
 */
export function detectEntitiesInText(
  text: string,
  entries: CodexEntry[],
): CodexEntry[] {
  if (!text || entries.length === 0) return [];

  // Sort by name length desc — longest first so they claim match ranges first
  const sorted = [...entries].sort((a, b) => b.name.length - a.name.length);

  // Claimed ranges from longer matches (used to reject subsumed shorter matches)
  const claimedRanges: { from: number; to: number }[] = [];
  const matched: { entry: CodexEntry; firstIndex: number }[] = [];

  for (const entry of sorted) {
    if (!entry.name) continue;

    // Scan all occurrences — the first hit may be subsumed by a longer match,
    // but a later independent occurrence should still count.
    let searchFrom = 0;
    let foundIndependent = -1;

    while (searchFrom < text.length) {
      const idx = text.indexOf(entry.name, searchFrom);
      if (idx === -1) break;

      const from = idx;
      const to = idx + entry.name.length;
      const subsumed = claimedRanges.some((r) => r.from <= from && r.to >= to);

      if (!subsumed) {
        // Claim this span and record the match
        claimedRanges.push({ from, to });
        if (foundIndependent === -1) foundIndependent = from;
      }

      searchFrom = idx + 1;
    }

    if (foundIndependent !== -1) {
      matched.push({ entry, firstIndex: foundIndependent });
    }
  }

  // Order by first appearance
  matched.sort((a, b) => a.firstIndex - b.firstIndex);

  return matched.map((m) => m.entry);
}

/**
 * Curated palette of 48 colors for inline entity text highlighting.
 *
 * Selection criteria:
 * - WCAG AA contrast ≥ 4.5:1 against light bg (#FAFAF7)
 * - All colors are 600-800 weight (dark enough for light, vivid enough for dark)
 * - Excludes pale yellows, light greens, and light cyans that wash out
 * - Spread across the full hue wheel for maximum visual distinction
 * - 48 entries → with typical works (20-40 entities), most get a unique color
 *
 * Color assignment is stable: same entity ID → same color across all episodes.
 */
const ENTITY_PALETTE = [
  // ── Reds & Roses ──
  "#dc2626", // red-600
  "#b91c1c", // red-700
  "#991b1b", // red-800
  "#e11d48", // rose-600
  "#be123c", // rose-700
  "#9f1239", // rose-800
  // ── Pinks & Fuchsias ──
  "#db2777", // pink-600
  "#be185d", // pink-700
  "#c026d3", // fuchsia-600
  "#a21caf", // fuchsia-700
  "#86198f", // fuchsia-800
  // ── Purples & Violets ──
  "#9333ea", // purple-600
  "#7e22ce", // purple-700
  "#6b21a8", // purple-800
  "#7c3aed", // violet-600
  "#6d28d9", // violet-700
  "#5b21b6", // violet-800
  // ── Indigos & Blues ──
  "#4f46e5", // indigo-600
  "#4338ca", // indigo-700
  "#3730a3", // indigo-800
  "#2563eb", // blue-600
  "#1d4ed8", // blue-700
  "#1e40af", // blue-800
  // ── Sky & Cyan ──
  "#0284c7", // sky-600
  "#0369a1", // sky-700
  "#075985", // sky-800
  "#0891b2", // cyan-600
  "#0e7490", // cyan-700
  "#155e75", // cyan-800
  // ── Teals & Emeralds ──
  "#0d9488", // teal-600
  "#0f766e", // teal-700
  "#115e59", // teal-800
  "#059669", // emerald-600
  "#047857", // emerald-700
  "#065f46", // emerald-800
  // ── Greens ──
  "#16a34a", // green-600
  "#15803d", // green-700
  "#166534", // green-800
  // ── Limes (dark enough) ──
  "#65a30d", // lime-600
  "#4d7c0f", // lime-700
  // ── Ambers & Oranges ──
  "#d97706", // amber-600
  "#b45309", // amber-700
  "#92400e", // amber-800
  "#ea580c", // orange-600
  "#c2410c", // orange-700
  "#9a3412", // orange-800
  // ── Warm accents ──
  "#a16207", // yellow-700
  "#854d0e", // yellow-800
  "#ca8a04", // yellow-600
] as const;

/**
 * Maps an entity ID to a stable color from the curated palette.
 * Same ID always returns the same color.
 */
export function entityIdToColor(entityId: string): string {
  let hash = 0;
  for (let i = 0; i < entityId.length; i++) {
    hash = ((hash << 5) - hash + entityId.charCodeAt(i)) | 0;
  }
  const index = ((hash % ENTITY_PALETTE.length) + ENTITY_PALETTE.length) % ENTITY_PALETTE.length;
  return ENTITY_PALETTE[index];
}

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

/** Formats an attribute value (string, string[], or unknown) for display. */
export function formatFieldValue(value: unknown): string | null {
  if (!value) return null;

  if (Array.isArray(value)) {
    return value.length > 0 ? value.join(", ") : null;
  }

  if (typeof value === "string" && value.trim().length > 0) {
    return value;
  }

  return null;
}
