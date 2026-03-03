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
