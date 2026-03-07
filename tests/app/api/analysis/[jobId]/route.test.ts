import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { GET } from "../../../../../app/api/analysis/[jobId]/route";
import { requireAuthWithClient } from "@/core/auth/auth-session";
import { getAnalysisJobForUser } from "@/features/analysis/services/analysis-job-service";

vi.mock("@/core/auth/auth-session", () => ({
  AuthError: class AuthError extends Error {},
  requireAuthWithClient: vi.fn(),
}));

vi.mock("@/features/analysis/services/analysis-job-service", () => ({
  getAnalysisJobForUser: vi.fn(),
}));

describe("GET /api/analysis/:jobId", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns VALIDATION_ERROR when job id is invalid", async () => {
    const response = await GET({} as unknown as NextRequest, {
      params: Promise.resolve({ jobId: "not-a-uuid" }),
    });
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "잡 ID 형식이 올바르지 않습니다.",
      },
    });
  });

  it("returns polling payload on success", async () => {
    vi.mocked(requireAuthWithClient).mockResolvedValue({
      supabaseClient: {} as never,
      user: {
        id: "user-1",
        email: "author@example.com",
      },
    });
    vi.mocked(getAnalysisJobForUser).mockResolvedValue({
      success: true,
      data: {
        job: {
          id: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
          workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
          userId: "user-1",
          episodeId: null,
          type: "extract_settings",
          status: "completed",
          inputParams: {},
          inputHash: null,
          resultSummary: { suggestions: 3 },
          model: "gpt-5-nano",
          tokenUsage: { promptTokens: 10, completionTokens: 5 },
          error: null,
          retryCount: 0,
          maxRetries: 2,
          createdAt: "2026-03-07T00:00:00.000Z",
          startedAt: "2026-03-07T00:00:01.000Z",
          finishedAt: "2026-03-07T00:00:10.000Z",
          estimatedCostKrw: null,
        },
      },
    });

    const response = await GET({} as unknown as NextRequest, {
      params: Promise.resolve({
        jobId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      }),
    });
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data.job).toMatchObject({
      id: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      status: "completed",
      resultSummary: { suggestions: 3 },
    });
  });

  it("returns NOT_FOUND when service reports no owned job", async () => {
    vi.mocked(requireAuthWithClient).mockResolvedValue({
      supabaseClient: {} as never,
      user: {
        id: "user-1",
        email: "author@example.com",
      },
    });
    vi.mocked(getAnalysisJobForUser).mockResolvedValue({
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "분석 잡을 찾을 수 없습니다.",
      },
    });

    const response = await GET({} as unknown as NextRequest, {
      params: Promise.resolve({
        jobId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
      }),
    });

    expect(response.status).toBe(404);
  });
});
