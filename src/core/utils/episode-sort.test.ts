import type { Episode } from "@/core/types/episode";
import { sortEpisodesByKey, isDragSortKey } from "./episode-sort";

const makeEpisode = (overrides: Partial<Episode>): Episode => ({
  id: "ep-1",
  workId: "w1",
  episodeNumber: 1,
  episodeType: "main",
  title: null,
  contentJson: null,
  contentText: null,
  charCount: 1000,
  charCountWithSpaces: 1100,
  status: "draft",
  writingTimeSeconds: 0,
  version: 1,
  lastSnapshotAt: null,
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
  ...overrides,
});

const episodes: Episode[] = [
  makeEpisode({
    id: "e1",
    episodeNumber: 1,
    title: "시작",
    status: "published",
    updatedAt: "2026-02-01T00:00:00Z",
  }),
  makeEpisode({
    id: "e2",
    episodeNumber: 3,
    title: "결전",
    status: "draft",
    updatedAt: "2026-02-03T00:00:00Z",
  }),
  makeEpisode({
    id: "e3",
    episodeNumber: 2,
    title: "갈등",
    status: "reviewing",
    updatedAt: "2026-02-02T00:00:00Z",
  }),
];

describe("sortEpisodesByKey", () => {
  it("sorts by number ascending", () => {
    const sorted = sortEpisodesByKey(episodes, "number-asc");
    expect(sorted.map((ep) => ep.episodeNumber)).toEqual([1, 2, 3]);
  });

  it("sorts by number descending", () => {
    const sorted = sortEpisodesByKey(episodes, "number-desc");
    expect(sorted.map((ep) => ep.episodeNumber)).toEqual([3, 2, 1]);
  });

  it("sorts by title ascending (Korean locale)", () => {
    const sorted = sortEpisodesByKey(episodes, "title-asc");
    expect(sorted.map((ep) => ep.title)).toEqual(["갈등", "결전", "시작"]);
  });

  it("uses fallback title for episodes without title", () => {
    const noTitleEpisodes = [
      makeEpisode({ id: "a", episodeNumber: 2, title: null }),
      makeEpisode({ id: "b", episodeNumber: 1, title: "가나다" }),
    ];
    const sorted = sortEpisodesByKey(noTitleEpisodes, "title-asc");
    // "2화" (fallback) sorts before "가나다" in Korean locale
    expect(sorted.map((ep) => ep.id)).toEqual(["a", "b"]);
  });

  it("uses 프롤로그 as fallback title for episode 0", () => {
    const withPrologue = [
      makeEpisode({ id: "a", episodeNumber: 0, title: null }),
      makeEpisode({ id: "b", episodeNumber: 1, title: null }),
    ];
    const sorted = sortEpisodesByKey(withPrologue, "title-asc");
    // "1화" sorts before "프롤로그" in Korean locale
    expect(sorted.map((ep) => ep.id)).toEqual(["b", "a"]);
  });

  it("sorts by status order", () => {
    const sorted = sortEpisodesByKey(episodes, "status");
    expect(sorted.map((ep) => ep.status)).toEqual([
      "draft",
      "reviewing",
      "published",
    ]);
  });

  it("preserves input order when status ranks are equal", () => {
    const sameStatusEpisodes = [
      makeEpisode({ id: "a", episodeNumber: 2, status: "draft" }),
      makeEpisode({ id: "b", episodeNumber: 1, status: "draft" }),
      makeEpisode({ id: "c", episodeNumber: 3, status: "reviewing" }),
    ];

    const sorted = sortEpisodesByKey(sameStatusEpisodes, "status");
    expect(sorted.map((ep) => ep.id)).toEqual(["a", "b", "c"]);
  });

  it("sorts by updatedAt descending", () => {
    const sorted = sortEpisodesByKey(episodes, "updated-desc");
    expect(sorted.map((ep) => ep.id)).toEqual(["e2", "e3", "e1"]);
  });

  it("does not mutate the original array", () => {
    const original = [...episodes];
    sortEpisodesByKey(episodes, "number-desc");
    expect(episodes).toEqual(original);
  });
});

describe("isDragSortKey", () => {
  it("returns true for number-asc", () => {
    expect(isDragSortKey("number-asc")).toBe(true);
  });

  it("returns true for number-desc", () => {
    expect(isDragSortKey("number-desc")).toBe(true);
  });

  it("returns false for title-asc", () => {
    expect(isDragSortKey("title-asc")).toBe(false);
  });

  it("returns false for status", () => {
    expect(isDragSortKey("status")).toBe(false);
  });

  it("returns false for updated-desc", () => {
    expect(isDragSortKey("updated-desc")).toBe(false);
  });
});
