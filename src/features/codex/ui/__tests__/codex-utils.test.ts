import { describe, expect, it } from "vitest";
import { formatEpisodeLabel, formatEpisodeRange } from "../codex-utils";

describe("codex-utils re-exports", () => {
  it("re-exports formatEpisodeLabel from core", () => {
    expect(formatEpisodeLabel(0)).toBe("프롤로그");
    expect(formatEpisodeLabel(1)).toBe("1화");
  });

  it("re-exports formatEpisodeRange from core", () => {
    expect(formatEpisodeRange(0, 5)).toBe("프롤로그 – 5화");
  });
});
