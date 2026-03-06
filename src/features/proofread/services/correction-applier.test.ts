import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ProofreadResult } from "@/core/types/proofread";
import { proofreadRepository as defaultProofreadRepository } from "@/features/proofread/data/proofread-repository";
import {
  __testables__,
  applyAllCorrectionsForUser,
  applyCorrectionForUser,
} from "@/features/proofread/services/correction-applier";

vi.mock("@/features/proofread/services/proofread-service", () => ({
  getProofreadJobForUser: vi.fn(),
  buildProofreadInputHash: (contentText: string) =>
    createHash("sha256").update(contentText, "utf8").digest("hex"),
}));

import { getProofreadJobForUser } from "@/features/proofread/services/proofread-service";

describe("correction-applier helpers", () => {
  it("applies one correction to plain text", () => {
    const result = __testables__.applyCorrectionToText("그 는 왔다", {
      id: "corr-1",
      type: "spacing",
      severity: "error",
      location: {
        paragraphIndex: 0,
        startOffset: 0,
        endOffset: 3,
      },
      original: "그 는",
      suggestion: "그는",
      appliedSuggestion: "그는",
      reason: "띄어쓰기",
      canAutoFix: true,
    });

    expect(result).toEqual({
      updatedText: "그는 왔다",
    });
  });

  it("applies one correction to prose mirror json while preserving surrounding structure", () => {
    const result = __testables__.applyCorrectionToContentJson(
      {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              { type: "text", text: "그 " },
              { type: "text", text: "는", marks: [{ type: "bold" }] },
              { type: "text", text: " 왔다" },
            ],
          },
        ],
      },
      {
        id: "corr-1",
        type: "spacing",
        severity: "error",
        location: {
          paragraphIndex: 0,
          startOffset: 0,
          endOffset: 3,
        },
        original: "그 는",
        suggestion: "그는",
        appliedSuggestion: "그는",
        reason: "띄어쓰기",
        canAutoFix: true,
      },
    );

    expect(result).toEqual({
      updatedContentJson: {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [
              { type: "text", text: "그는" },
              { type: "text", text: " 왔다" },
            ],
          },
        ],
      },
    });
  });
});

describe("correction-applier service", () => {
  const proofreadResult: ProofreadResult = {
    corrections: [
      {
        id: "corr-1",
        type: "spacing",
        severity: "error",
        location: {
          paragraphIndex: 0,
          startOffset: 0,
          endOffset: 3,
        },
        original: "그 는",
        suggestion: "그는",
        reason: "띄어쓰기",
        canAutoFix: true,
      },
      {
        id: "corr-2",
        type: "spacing",
        severity: "error",
        location: {
          paragraphIndex: 1,
          startOffset: 0,
          endOffset: 5,
        },
        original: "안 녕 해",
        suggestion: "안녕해",
        reason: "띄어쓰기",
        canAutoFix: true,
      },
    ],
    skipped: [],
    stats: {
      totalErrors: 2,
      totalSuggestions: 0,
      totalSkipped: 0,
    },
  };

  const proofreadRepository = {
    getProofreadJob: vi.fn(),
    getEpisodeForProofread: vi.fn(),
    updateEpisodeContentForProofread: vi.fn(),
  };

  const context = {
    supabaseClient: {} as never,
    user: {
      id: "173ee39e-f4d7-4ee0-9bd9-c20cc85d6b59",
      email: "test@example.com",
    },
    proofreadRepository: proofreadRepository as never,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getProofreadJobForUser).mockResolvedValue({
      success: true,
      data: {
        job: {
          id: "a566223d-db79-4d72-a447-963acb6d8f81",
          workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
          userId: "173ee39e-f4d7-4ee0-9bd9-c20cc85d6b59",
          episodeId: "f205315a-334c-4634-a502-840d164f463f",
          type: "proofread",
          status: "completed",
          inputParams: null,
          inputHash: null,
          result: proofreadResult,
          model: "gpt-5-nano",
          tokenUsage: null,
          error: null,
          retryCount: 0,
          maxRetries: 2,
          createdAt: "2026-03-06T00:00:00.000Z",
          startedAt: "2026-03-06T00:00:01.000Z",
          finishedAt: "2026-03-06T00:00:02.000Z",
          estimatedCostKrw: null,
        },
      },
    });
  });

  it("applies a single correction and bumps the episode version", async () => {
    proofreadRepository.getEpisodeForProofread.mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: "그 는 왔다\n안 녕 해",
      contentJson: {
        type: "doc",
        content: [
          { type: "paragraph", content: [{ type: "text", text: "그 는 왔다" }] },
          { type: "paragraph", content: [{ type: "text", text: "안 녕 해" }] },
        ],
      },
      version: 4,
    });
    proofreadRepository.updateEpisodeContentForProofread.mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: "그는 왔다\n안 녕 해",
      contentJson: {
        type: "doc",
        content: [
          { type: "paragraph", content: [{ type: "text", text: "그는 왔다" }] },
          { type: "paragraph", content: [{ type: "text", text: "안 녕 해" }] },
        ],
      },
      version: 5,
    });

    const result = await applyCorrectionForUser(
      {
        workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
        episodeId: "f205315a-334c-4634-a502-840d164f463f",
        jobId: "a566223d-db79-4d72-a447-963acb6d8f81",
        correctionId: "corr-1",
      },
      context as never,
    );

    expect(result).toEqual({
      success: true,
      data: {
        version: 5,
        appliedCount: 1,
      },
    });
    expect(proofreadRepository.updateEpisodeContentForProofread).toHaveBeenCalledWith(
      {} as never,
      expect.objectContaining({
        contentText: "그는 왔다\n안 녕 해",
        nextVersion: 5,
        expectedCurrentVersion: 4,
      }),
    );
  });

  it("applies all corrections in reverse order so offsets stay stable", async () => {
    proofreadRepository.getEpisodeForProofread.mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: "그 는 왔다\n안 녕 해",
      contentJson: {
        type: "doc",
        content: [
          { type: "paragraph", content: [{ type: "text", text: "그 는 왔다" }] },
          { type: "paragraph", content: [{ type: "text", text: "안 녕 해" }] },
        ],
      },
      version: 4,
    });
    proofreadRepository.updateEpisodeContentForProofread.mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: "그는 왔다\n안녕해",
      contentJson: {
        type: "doc",
        content: [
          { type: "paragraph", content: [{ type: "text", text: "그는 왔다" }] },
          { type: "paragraph", content: [{ type: "text", text: "안녕해" }] },
        ],
      },
      version: 5,
    });

    const result = await applyAllCorrectionsForUser(
      {
        workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
        episodeId: "f205315a-334c-4634-a502-840d164f463f",
        jobId: "a566223d-db79-4d72-a447-963acb6d8f81",
      },
      context as never,
    );

    expect(result).toEqual({
      success: true,
      data: {
        version: 5,
        appliedCount: 2,
      },
    });
    expect(proofreadRepository.updateEpisodeContentForProofread).toHaveBeenCalledWith(
      {} as never,
      expect.objectContaining({
        contentText: "그는 왔다\n안녕해",
      }),
    );
  });

  it("applies same-start replacements before insertions in a bulk apply", async () => {
    vi.mocked(getProofreadJobForUser).mockResolvedValueOnce({
      success: true,
      data: {
        job: {
          id: "a566223d-db79-4d72-a447-963acb6d8f81",
          workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
          userId: "173ee39e-f4d7-4ee0-9bd9-c20cc85d6b59",
          episodeId: "f205315a-334c-4634-a502-840d164f463f",
          type: "proofread",
          status: "completed",
          inputParams: null,
          inputHash: null,
          result: {
            corrections: [
              {
                id: "corr-insert",
                type: "style",
                severity: "suggestion",
                location: {
                  paragraphIndex: 0,
                  startOffset: 0,
                  endOffset: 0,
                },
                original: "",
                suggestion: "정말 ",
                reason: "강조 표현",
                canAutoFix: false,
              },
              {
                id: "corr-replace",
                type: "style",
                severity: "suggestion",
                location: {
                  paragraphIndex: 0,
                  startOffset: 0,
                  endOffset: 2,
                },
                original: "나는",
                suggestion: "내가",
                reason: "문맥 보정",
                canAutoFix: false,
              },
            ],
            skipped: [],
            stats: {
              totalErrors: 0,
              totalSuggestions: 2,
              totalSkipped: 0,
            },
          },
          model: "gpt-5-nano",
          tokenUsage: null,
          error: null,
          retryCount: 0,
          maxRetries: 2,
          createdAt: "2026-03-06T00:00:00.000Z",
          startedAt: "2026-03-06T00:00:01.000Z",
          finishedAt: "2026-03-06T00:00:02.000Z",
          estimatedCostKrw: null,
        },
      },
    });
    proofreadRepository.getEpisodeForProofread.mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: "나는 왔다",
      contentJson: {
        type: "doc",
        content: [{ type: "paragraph", content: [{ type: "text", text: "나는 왔다" }] }],
      },
      version: 4,
    });
    proofreadRepository.updateEpisodeContentForProofread.mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: "정말 내가 왔다",
      contentJson: {
        type: "doc",
        content: [{ type: "paragraph", content: [{ type: "text", text: "정말 내가 왔다" }] }],
      },
      version: 5,
    });

    const result = await applyAllCorrectionsForUser(
      {
        workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
        episodeId: "f205315a-334c-4634-a502-840d164f463f",
        jobId: "a566223d-db79-4d72-a447-963acb6d8f81",
      },
      context as never,
    );

    expect(result).toEqual({
      success: true,
      data: {
        version: 5,
        appliedCount: 2,
      },
    });
    expect(proofreadRepository.updateEpisodeContentForProofread).toHaveBeenCalledWith(
      {} as never,
      expect.objectContaining({
        contentText: "정말 내가 왔다",
      }),
    );
  });

  it("returns STALE_CORRECTION when source text no longer matches", async () => {
    proofreadRepository.getEpisodeForProofread.mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: "그는 왔다",
      contentJson: {
        type: "doc",
        content: [{ type: "paragraph", content: [{ type: "text", text: "그는 왔다" }] }],
      },
      version: 4,
    });

    const result = await applyCorrectionForUser(
      {
        workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
        episodeId: "f205315a-334c-4634-a502-840d164f463f",
        jobId: "a566223d-db79-4d72-a447-963acb6d8f81",
        correctionId: "corr-1",
      },
      context as never,
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "STALE_CORRECTION",
        message: "교정 대상 텍스트가 이미 변경되었습니다. 새로 교정을 실행해주세요.",
      },
    });
  });

  it("returns STALE_CORRECTION when an insertion correction comes from an older proofread snapshot", async () => {
    vi.mocked(getProofreadJobForUser).mockResolvedValueOnce({
      success: true,
      data: {
        job: {
          id: "a566223d-db79-4d72-a447-963acb6d8f81",
          workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
          userId: "173ee39e-f4d7-4ee0-9bd9-c20cc85d6b59",
          episodeId: "f205315a-334c-4634-a502-840d164f463f",
          type: "proofread",
          status: "completed",
          inputParams: null,
          inputHash: createHash("sha256").update("그는 왔다", "utf8").digest("hex"),
          result: {
            corrections: [
              {
                id: "corr-insert",
                type: "style",
                severity: "suggestion",
                location: {
                  paragraphIndex: 0,
                  startOffset: 0,
                  endOffset: 0,
                },
                original: "",
                suggestion: "정말 ",
                reason: "강조 표현",
                canAutoFix: false,
              },
            ],
            skipped: [],
            stats: {
              totalErrors: 0,
              totalSuggestions: 1,
              totalSkipped: 0,
            },
          },
          model: "gpt-5-nano",
          tokenUsage: null,
          error: null,
          retryCount: 0,
          maxRetries: 2,
          createdAt: "2026-03-06T00:00:00.000Z",
          startedAt: "2026-03-06T00:00:01.000Z",
          finishedAt: "2026-03-06T00:00:02.000Z",
          estimatedCostKrw: null,
        },
      },
    });
    proofreadRepository.getEpisodeForProofread.mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: "이미 수정된 원고",
      contentJson: {
        type: "doc",
        content: [{ type: "paragraph", content: [{ type: "text", text: "이미 수정된 원고" }] }],
      },
      version: 4,
    });

    const result = await applyCorrectionForUser(
      {
        workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
        episodeId: "f205315a-334c-4634-a502-840d164f463f",
        jobId: "a566223d-db79-4d72-a447-963acb6d8f81",
        correctionId: "corr-insert",
      },
      context as never,
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "STALE_CORRECTION",
        message: "교정 대상 텍스트가 이미 변경되었습니다. 새로 교정을 실행해주세요.",
      },
    });
    expect(proofreadRepository.updateEpisodeContentForProofread).not.toHaveBeenCalled();
  });

  it("rejects applying a proofread job that belongs to a different episode", async () => {
    vi.mocked(getProofreadJobForUser).mockResolvedValueOnce({
      success: true,
      data: {
        job: {
          id: "a566223d-db79-4d72-a447-963acb6d8f81",
          workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
          userId: "173ee39e-f4d7-4ee0-9bd9-c20cc85d6b59",
          episodeId: "other-episode-id",
          type: "proofread",
          status: "completed",
          inputParams: null,
          inputHash: "hash",
          result: proofreadResult,
          model: "gpt-5-nano",
          tokenUsage: null,
          error: null,
          retryCount: 0,
          maxRetries: 2,
          createdAt: "2026-03-06T00:00:00.000Z",
          startedAt: "2026-03-06T00:00:01.000Z",
          finishedAt: "2026-03-06T00:00:02.000Z",
          estimatedCostKrw: null,
        },
      },
    });

    const result = await applyCorrectionForUser(
      {
        workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
        episodeId: "f205315a-334c-4634-a502-840d164f463f",
        jobId: "a566223d-db79-4d72-a447-963acb6d8f81",
        correctionId: "corr-1",
      },
      context as never,
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "요청한 교정 작업이 현재 회차와 일치하지 않습니다.",
      },
    });
    expect(proofreadRepository.getEpisodeForProofread).not.toHaveBeenCalled();
  });

  it("returns CONCURRENT_UPDATE when the episode changed before write", async () => {
    proofreadRepository.getEpisodeForProofread.mockResolvedValue({
      id: "f205315a-334c-4634-a502-840d164f463f",
      workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
      contentText: "그 는 왔다",
      contentJson: {
        type: "doc",
        content: [{ type: "paragraph", content: [{ type: "text", text: "그 는 왔다" }] }],
      },
      version: 4,
    });
    proofreadRepository.updateEpisodeContentForProofread.mockResolvedValue(null);

    const result = await applyCorrectionForUser(
      {
        workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
        episodeId: "f205315a-334c-4634-a502-840d164f463f",
        jobId: "a566223d-db79-4d72-a447-963acb6d8f81",
        correctionId: "corr-1",
      },
      context as never,
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "CONCURRENT_UPDATE",
        message: "회차가 다른 요청에서 먼저 저장되었습니다. 새로고침 후 다시 시도해주세요.",
      },
    });
  });

  it("falls back to the default proofread repository when the optional context repository is omitted", async () => {
    const getEpisodeSpy = vi
      .spyOn(defaultProofreadRepository, "getEpisodeForProofread")
      .mockResolvedValue({
        id: "f205315a-334c-4634-a502-840d164f463f",
        workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
        contentText: "그 는 왔다\n안 녕 해",
        contentJson: {
          type: "doc",
          content: [
            { type: "paragraph", content: [{ type: "text", text: "그 는 왔다" }] },
            { type: "paragraph", content: [{ type: "text", text: "안 녕 해" }] },
          ],
        },
        version: 4,
      });
    const updateEpisodeSpy = vi
      .spyOn(defaultProofreadRepository, "updateEpisodeContentForProofread")
      .mockResolvedValue({
        id: "f205315a-334c-4634-a502-840d164f463f",
        workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
        contentText: "그는 왔다\n안 녕 해",
        contentJson: {
          type: "doc",
          content: [
            { type: "paragraph", content: [{ type: "text", text: "그는 왔다" }] },
            { type: "paragraph", content: [{ type: "text", text: "안 녕 해" }] },
          ],
        },
        version: 5,
      });

    const result = await applyCorrectionForUser(
      {
        workId: "631e155b-cafb-4a3e-9bb0-1dff1d7988fe",
        episodeId: "f205315a-334c-4634-a502-840d164f463f",
        jobId: "a566223d-db79-4d72-a447-963acb6d8f81",
        correctionId: "corr-1",
      },
      {
        supabaseClient: {} as never,
        user: {
          id: "173ee39e-f4d7-4ee0-9bd9-c20cc85d6b59",
          email: "test@example.com",
        },
      } as never,
    );

    expect(result).toEqual({
      success: true,
      data: {
        version: 5,
        appliedCount: 1,
      },
    });
    expect(getEpisodeSpy).toHaveBeenCalledOnce();
    expect(updateEpisodeSpy).toHaveBeenCalledOnce();

    getEpisodeSpy.mockRestore();
    updateEpisodeSpy.mockRestore();
  });
});
