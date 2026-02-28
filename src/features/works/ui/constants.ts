import type { WorkPlatform, WorkStatus } from "@/core/types/work";
import type { EpisodeStatus } from "@/core/types/episode";

/**
 * Genre presets for the work creation form.
 * Backend stores genre as a free-form string; these are the UI-provided options.
 */
export const GENRE_PRESETS = [
  { value: "fantasy", label: "판타지", color: "var(--purple)", dotColor: "#8B5CF6" },
  { value: "hunter", label: "헌터물", color: "var(--coral)", dotColor: "#F0625E" },
  { value: "regression", label: "회귀물", color: "var(--info)", dotColor: "#3B82F6" },
  { value: "romance", label: "로맨스", color: "var(--genre-romance)", dotColor: "#EC4899" },
  { value: "academy", label: "아카데미", color: "var(--warning)", dotColor: "#F59E0B" },
  { value: "possession", label: "빙의/환생", color: "var(--success)", dotColor: "#10B981" },
  { value: "martial", label: "무협", color: "var(--genre-martial)", dotColor: "#B45309" },
  { value: "modern", label: "현대물", color: "var(--ink-light)", dotColor: "#475569" },
] as const;

/**
 * Platform options for work creation form.
 * The "none" option maps to null when sent to the backend.
 */
export const PLATFORM_OPTIONS: {
  value: WorkPlatform | "none";
  label: string;
  color?: string;
}[] = [
  { value: "kakaopage", label: "카카오페이지", color: "#D4A017" },
  { value: "munpia", label: "문피아", color: "#2B6CB0" },
  { value: "novelpia", label: "노벨피아", color: "#805AD5" },
  { value: "series", label: "네이버 시리즈", color: "#00A32E" },
  { value: "ridi", label: "리디", color: "#1F8CE6" },
  { value: "none", label: "미정" },
];

/**
 * Display metadata for work statuses.
 */
export const WORK_STATUS_DISPLAY: Record<
  WorkStatus,
  { label: string; variant: "success" | "warning" | "muted" | "info" }
> = {
  active: { label: "연재 중", variant: "success" },
  completed: { label: "완결", variant: "muted" },
  hiatus: { label: "휴재", variant: "warning" },
  archived: { label: "보관됨", variant: "muted" },
};

/**
 * Maps genre string to display metadata.
 * Falls back to default for unknown genres.
 */
export function getGenreDisplay(genre: string | null): {
  label: string;
  variant: "coral" | "success" | "warning" | "error" | "info" | "purple" | "muted" | "default";
} {
  if (!genre) return { label: "미지정", variant: "default" };
  const preset = GENRE_PRESETS.find((g) => g.value === genre);
  if (!preset) return { label: genre, variant: "default" };

  const GENRE_TO_BADGE_VARIANT: Record<string, "coral" | "success" | "warning" | "info" | "purple" | "muted"> = {
    fantasy: "purple",
    hunter: "coral",
    regression: "info",
    romance: "coral",
    academy: "warning",
    possession: "success",
    martial: "warning",
    modern: "muted",
  };

  return {
    label: preset.label,
    variant: GENRE_TO_BADGE_VARIANT[genre] ?? "default",
  };
}

/**
 * Returns display metadata with hex color for each genre in a comma-separated string.
 */
export function getGenreDisplayList(genre: string | null): Array<{
  label: string;
  color: string;
}> {
  if (!genre) return [{ label: "미지정", color: "#94A3B8" }];
  return genre.split(",").map((g) => {
    const trimmed = g.trim();
    const preset = GENRE_PRESETS.find((p) => p.value === trimmed);
    return {
      label: preset?.label ?? trimmed,
      color: preset?.dotColor ?? "#94A3B8",
    };
  });
}

/**
 * Returns display labels with hex color for each platform in a comma-separated string.
 */
export function getPlatformDisplayList(platform: string | null): Array<{
  value: string;
  label: string;
  color: string;
}> {
  if (!platform) return [];
  const results: Array<{ value: string; label: string; color: string }> = [];
  for (const p of platform.split(",")) {
    const trimmed = p.trim();
    if (!trimmed || trimmed === "none") continue;
    const found = PLATFORM_OPTIONS.find((opt) => opt.value === trimmed);
    if (found) {
      results.push({
        value: String(found.value),
        label: found.label,
        color: found.color ?? "#94A3B8",
      });
    }
  }
  return results;
}

/**
 * Display metadata for episode statuses.
 */
export const EPISODE_STATUS_DISPLAY: Record<
  EpisodeStatus,
  { label: string; variant: "muted" | "warning" | "purple" | "success" | "info" }
> = {
  draft: { label: "초안", variant: "muted" },
  reviewing: { label: "퇴고 중", variant: "warning" },
  proofread: { label: "교정 완료", variant: "purple" },
  ready: { label: "발행 준비", variant: "success" },
  published: { label: "발행 완료", variant: "info" },
};
