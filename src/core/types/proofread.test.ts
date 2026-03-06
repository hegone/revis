import { describe, expect, it } from "vitest";
import {
  proofreadResultSchema,
  correctionSchema,
  skippedItemSchema,
} from "@/core/types/proofread";

describe("proofread types", () => {
  it("parses proofread result with corrections and skipped items", () => {
    const parsed = proofreadResultSchema.parse({
      corrections: [
        {
          id: "corr-1",
          type: "spacing",
          severity: "error",
          location: {
            paragraphIndex: 0,
            startOffset: 3,
            endOffset: 5,
          },
          original: "되 었다",
          suggestion: "되었다",
          reason: "띄어쓰기를 수정합니다.",
          canAutoFix: true,
        },
      ],
      skipped: [
        {
          text: "으아아아아",
          reason: "intentional_exclamation",
          paragraphIndex: 1,
        },
      ],
      stats: {
        totalErrors: 1,
        totalSuggestions: 0,
        totalSkipped: 1,
      },
    });

    expect(parsed.corrections[0]?.location.startOffset).toBe(3);
    expect(parsed.skipped[0]?.reason).toBe("intentional_exclamation");
  });

  it("rejects negative paragraph offsets", () => {
    const parsed = correctionSchema.safeParse({
      id: "corr-1",
      type: "spacing",
      severity: "error",
      location: {
        paragraphIndex: 0,
        startOffset: -1,
        endOffset: 3,
      },
      original: "띄 어쓰기",
      suggestion: "띄어쓰기",
      reason: "띄어쓰기 오류입니다.",
      canAutoFix: true,
    });

    expect(parsed.success).toBe(false);
  });

  it("rejects unknown skipped reasons", () => {
    const parsed = skippedItemSchema.safeParse({
      text: "...",
      reason: "made_up_reason",
      paragraphIndex: 0,
    });

    expect(parsed.success).toBe(false);
  });

  it("rejects duplicate correction ids", () => {
    const parsed = proofreadResultSchema.safeParse({
      corrections: [
        {
          id: "corr-1",
          type: "spacing",
          severity: "error",
          location: {
            paragraphIndex: 0,
            startOffset: 0,
            endOffset: 2,
          },
          original: "그 ",
          suggestion: "그",
          reason: "띄어쓰기 오류입니다.",
          canAutoFix: true,
        },
        {
          id: "corr-1",
          type: "spacing",
          severity: "error",
          location: {
            paragraphIndex: 0,
            startOffset: 3,
            endOffset: 5,
          },
          original: "는 ",
          suggestion: "는",
          reason: "띄어쓰기 오류입니다.",
          canAutoFix: true,
        },
      ],
      skipped: [],
      stats: {
        totalErrors: 2,
        totalSuggestions: 0,
        totalSkipped: 0,
      },
    });

    expect(parsed.success).toBe(false);
  });

  it("rejects overlapping corrections in the same paragraph", () => {
    const parsed = proofreadResultSchema.safeParse({
      corrections: [
        {
          id: "corr-1",
          type: "spacing",
          severity: "error",
          location: {
            paragraphIndex: 0,
            startOffset: 0,
            endOffset: 4,
          },
          original: "안 녕",
          suggestion: "안녕",
          reason: "띄어쓰기 오류입니다.",
          canAutoFix: true,
        },
        {
          id: "corr-2",
          type: "spacing",
          severity: "error",
          location: {
            paragraphIndex: 0,
            startOffset: 3,
            endOffset: 6,
          },
          original: "녕 하",
          suggestion: "녕하",
          reason: "띄어쓰기 오류입니다.",
          canAutoFix: true,
        },
      ],
      skipped: [],
      stats: {
        totalErrors: 2,
        totalSuggestions: 0,
        totalSkipped: 0,
      },
    });

    expect(parsed.success).toBe(false);
  });

  it("rejects mismatched stats", () => {
    const parsed = proofreadResultSchema.safeParse({
      corrections: [
        {
          id: "corr-1",
          type: "spacing",
          severity: "error",
          location: {
            paragraphIndex: 0,
            startOffset: 0,
            endOffset: 2,
          },
          original: "그 ",
          suggestion: "그",
          reason: "띄어쓰기 오류입니다.",
          canAutoFix: true,
        },
      ],
      skipped: [],
      stats: {
        totalErrors: 0,
        totalSuggestions: 0,
        totalSkipped: 0,
      },
    });

    expect(parsed.success).toBe(false);
  });
});
