import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { POST } from "../../../../app/api/analysis/route";
import { requireAuthWithClient } from "@/core/auth/auth-session";
import { enqueueAnalysisJobForUser } from "@/features/analysis/services/analysis-job-service";

vi.mock("@/core/auth/auth-session", () => ({
  AuthError: class AuthError extends Error {},
  requireAuthWithClient: vi.fn(),
}));

vi.mock("@/features/analysis/services/analysis-job-service", () => ({
  enqueueAnalysisJobForUser: vi.fn(),
}));

describe("POST /api/analysis", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns VALIDATION_ERROR when request body is not JSON", async () => {
    const response = await POST(
      new Request("http://localhost:3000/api/analysis", {
        method: "POST",
        body: "not-json",
        headers: { "content-type": "application/json" },
      }) as unknown as NextRequest,
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "요청 본문 형식이 올바르지 않습니다.",
      },
    });
  });

  it("rejects extract_settings requests missing episodeId before enqueue", async () => {
    const response = await POST(
      new Request("http://localhost:3000/api/analysis", {
        method: "POST",
        body: JSON.stringify({
          workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
          type: "extract_settings",
        }),
        headers: { "content-type": "application/json" },
      }) as unknown as NextRequest,
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "extract_settings 작업에는 회차 ID가 필요합니다.",
      },
    });
    expect(enqueueAnalysisJobForUser).not.toHaveBeenCalled();
  });

  it("rejects extract_settings requests with malformed params before enqueue", async () => {
    const response = await POST(
      new Request("http://localhost:3000/api/analysis", {
        method: "POST",
        body: JSON.stringify({
          workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
          episodeId: "8d7d7c52-ae97-4c73-9d3a-7759ed600b31",
          type: "extract_settings",
          params: {
            forceRefresh: "true",
          },
        }),
        headers: { "content-type": "application/json" },
      }) as unknown as NextRequest,
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "forceRefresh는 불리언이어야 합니다.",
      },
    });
    expect(enqueueAnalysisJobForUser).not.toHaveBeenCalled();
  });

  it("returns job id and initial status on success", async () => {
    vi.mocked(requireAuthWithClient).mockResolvedValue({
      supabaseClient: {} as never,
      user: {
        id: "user-1",
        email: "author@example.com",
      },
    });
    vi.mocked(enqueueAnalysisJobForUser).mockResolvedValue({
      success: true,
      data: {
        job: {
          id: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
          workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
          userId: "user-1",
          episodeId: "8d7d7c52-ae97-4c73-9d3a-7759ed600b31",
          type: "extract_settings",
          status: "pending",
          inputParams: {},
          inputHash: null,
          resultSummary: null,
          model: null,
          tokenUsage: null,
          error: null,
          retryCount: 0,
          maxRetries: 2,
          createdAt: "2026-03-07T00:00:00.000Z",
          startedAt: null,
          finishedAt: null,
          estimatedCostKrw: null,
        },
      },
    });

    const response = await POST(
      new Request("http://localhost:3000/api/analysis", {
        method: "POST",
        body: JSON.stringify({
          workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
          episodeId: "8d7d7c52-ae97-4c73-9d3a-7759ed600b31",
          type: "extract_settings",
        }),
        headers: { "content-type": "application/json" },
      }) as unknown as NextRequest,
    );
    const body = await response.json();

    expect(response.status).toBe(202);
    expect(body).toEqual({
      data: {
        jobId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
        status: "pending",
      },
    });
  });

  it("maps active job limit errors to 429", async () => {
    vi.mocked(requireAuthWithClient).mockResolvedValue({
      supabaseClient: {} as never,
      user: {
        id: "user-1",
        email: "author@example.com",
      },
    });
    vi.mocked(enqueueAnalysisJobForUser).mockResolvedValue({
      success: false,
      error: {
        code: "ACTIVE_JOB_LIMIT_EXCEEDED",
        message: "동시에 처리 중인 분석 작업은 2개까지 가능합니다.",
      },
    });

    const response = await POST(
      new Request("http://localhost:3000/api/analysis", {
        method: "POST",
        body: JSON.stringify({
          workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
          episodeId: "8d7d7c52-ae97-4c73-9d3a-7759ed600b31",
          type: "extract_settings",
        }),
        headers: { "content-type": "application/json" },
      }) as unknown as NextRequest,
    );

    expect(response.status).toBe(429);
  });
});
