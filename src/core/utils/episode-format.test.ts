import { describe, expect, it } from "vitest";
import { formatEpisodeLabel, formatEpisodeRange } from "./episode-format";

describe("formatEpisodeLabel", () => {
  it("returns 프롤로그 for episode 0", () => {
    expect(formatEpisodeLabel(0)).toBe("프롤로그");
  });

  it("returns N화 for non-zero episodes", () => {
    expect(formatEpisodeLabel(1)).toBe("1화");
    expect(formatEpisodeLabel(42)).toBe("42화");
  });

  it("returns N화 for negative numbers", () => {
    expect(formatEpisodeLabel(-1)).toBe("-1화");
  });
});

describe("formatEpisodeRange", () => {
  it("returns null when both endpoints are null", () => {
    expect(formatEpisodeRange(null, null)).toBeNull();
  });

  it("formats range with episode 0 as 프롤로그", () => {
    expect(formatEpisodeRange(0, 5)).toBe("프롤로그 – 5화");
  });

  it("formats normal episode range", () => {
    expect(formatEpisodeRange(1, 10)).toBe("1화 – 10화");
  });

  it("formats open-ended range (first only)", () => {
    expect(formatEpisodeRange(0, null)).toBe("프롤로그~");
    expect(formatEpisodeRange(3, null)).toBe("3화~");
  });

  it("formats open-ended range (last only)", () => {
    expect(formatEpisodeRange(null, 5)).toBe("~5화");
  });

  it("uses compact separator when compact option is true", () => {
    expect(formatEpisodeRange(0, 3, { compact: true })).toBe("프롤로그–3화");
    expect(formatEpisodeRange(1, 10, { compact: true })).toBe("1화–10화");
  });
});
