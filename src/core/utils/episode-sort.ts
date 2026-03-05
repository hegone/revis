import type { EpisodeSummary } from "@/core/types/episode";
import { formatEpisodeLabel } from "@/core/utils/episode-format";

export type EpisodeSortKey =
  | "number-asc"
  | "number-desc"
  | "title-asc"
  | "status"
  | "updated-desc";

export const EPISODE_SORT_OPTIONS: { key: EpisodeSortKey; label: string }[] = [
  { key: "number-asc", label: "회차순" },
  { key: "number-desc", label: "최신순" },
  { key: "title-asc", label: "제목순" },
  { key: "status", label: "상태순" },
  { key: "updated-desc", label: "수정일순" },
];

const STATUS_ORDER: Record<string, number> = {
  draft: 0,
  reviewing: 1,
  proofread: 2,
  ready: 3,
  published: 4,
};

export function sortEpisodesByKey(
  episodes: EpisodeSummary[],
  sortKey: EpisodeSortKey,
): EpisodeSummary[] {
  const copy = [...episodes];
  switch (sortKey) {
    case "number-asc":
      return copy.sort((a, b) => a.episodeNumber - b.episodeNumber);
    case "number-desc":
      return copy.sort((a, b) => b.episodeNumber - a.episodeNumber);
    case "title-asc":
      return copy.sort((a, b) => {
        const aTitle = a.title ?? formatEpisodeLabel(a.episodeNumber);
        const bTitle = b.title ?? formatEpisodeLabel(b.episodeNumber);
        return aTitle.localeCompare(bTitle, "ko");
      });
    case "status":
      return copy.sort(
        (a, b) =>
          (STATUS_ORDER[a.status] ?? 99) - (STATUS_ORDER[b.status] ?? 99),
      );
    case "updated-desc":
      return copy.sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );
  }
}

/** DnD is only meaningful when sorting by episode number */
export function isDragSortKey(key: EpisodeSortKey): boolean {
  return key === "number-asc" || key === "number-desc";
}
