import { describe, it, expect, vi, afterEach } from "vitest";
import { formatRelativeTime } from "@/core/utils/relative-time";

describe("formatRelativeTime", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("returns '방금 전' for times less than 1 minute ago", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-01T12:00:30Z"));
    expect(formatRelativeTime("2026-03-01T12:00:00Z")).toBe("방금 전");
  });

  it("returns minutes for times less than 1 hour ago", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-01T12:30:00Z"));
    expect(formatRelativeTime("2026-03-01T12:00:00Z")).toBe("30분 전");
  });

  it("returns hours for times less than 1 day ago", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-01T14:00:00Z"));
    expect(formatRelativeTime("2026-03-01T12:00:00Z")).toBe("2시간 전");
  });

  it("returns '어제' for times 1 day ago", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-02T12:00:00Z"));
    expect(formatRelativeTime("2026-03-01T12:00:00Z")).toBe("어제");
  });

  it("returns days for times 2-6 days ago", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-04T12:00:00Z"));
    expect(formatRelativeTime("2026-03-01T12:00:00Z")).toBe("3일 전");
  });

  it("returns date string for times 7+ days ago", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-15T12:00:00Z"));
    expect(formatRelativeTime("2026-03-01T12:00:00Z")).toBe("2026-03-01");
  });
});
