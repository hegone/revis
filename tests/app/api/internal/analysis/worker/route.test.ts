import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { NextRequest } from "next/server";
import { POST } from "../../../../../../app/api/internal/analysis/worker/route";
import { runAnalysisWorkerBatch } from "@/features/analysis/services/analysis-job-service";

const ANALYSIS_WORKER_ROUTE_PATH = resolve(
  process.cwd(),
  "app/api/internal/analysis/worker/route.ts",
);

vi.mock("@/core/config/env", () => ({
  getAnalysisWorkerEnvironment: vi.fn().mockReturnValue({
    ANALYSIS_WORKER_SHARED_SECRET: "shared-secret",
  }),
}));

vi.mock("@/core/db/supabase/service-role", () => ({
  createServiceRoleSupabaseClient: vi.fn().mockReturnValue({}),
}));

vi.mock("@/features/analysis/services/analysis-job-service", () => ({
  runAnalysisWorkerBatch: vi.fn(),
}));

describe("POST /api/internal/analysis/worker", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects requests without the shared secret", async () => {
    const response = await POST(
      new Request("http://localhost:3000/api/internal/analysis/worker", {
        method: "POST",
        body: JSON.stringify({}),
        headers: { "content-type": "application/json" },
      }) as unknown as NextRequest,
    );
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body).toEqual({
      error: {
        code: "UNAUTHORIZED",
        message: "내부 워커 인증에 실패했습니다.",
      },
    });
  });

  it("returns worker batch summary when the dispatch shell succeeds", async () => {
    vi.mocked(runAnalysisWorkerBatch).mockResolvedValue({
      success: true,
      data: {
        reservedCount: 1,
        completedCount: 1,
        failedCount: 0,
        retriedCount: 0,
        jobs: [
          {
            jobId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
            type: "extract_settings",
            status: "completed",
          },
        ],
      },
    });

    const response = await POST(
      new Request("http://localhost:3000/api/internal/analysis/worker", {
        method: "POST",
        body: JSON.stringify({ batchSize: 1 }),
        headers: {
          "content-type": "application/json",
          "x-revis-analysis-worker-secret": "shared-secret",
        },
      }) as unknown as NextRequest,
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data).toEqual({
      reservedCount: 1,
      completedCount: 1,
      failedCount: 0,
      retriedCount: 0,
      jobs: [
        {
          jobId: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
          type: "extract_settings",
          status: "completed",
        },
      ],
    });
  });

  it("passes analysis job metadata into candidate embedding requests", () => {
    const routeSource = readFileSync(ANALYSIS_WORKER_ROUTE_PATH, "utf8");

    expect(routeSource).toMatch(
      /generateEmbedding\(candidateName,\s*\{\s*jobId: input\.jobId,\s*type: "extract_settings",\s*\}\)/,
    );
  });

  it("rejects malformed JSON instead of defaulting to an empty batch request", async () => {
    const response = await POST(
      new Request("http://localhost:3000/api/internal/analysis/worker", {
        method: "POST",
        body: "{",
        headers: {
          "content-type": "application/json",
          "x-revis-analysis-worker-secret": "shared-secret",
        },
      }) as unknown as NextRequest,
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "요청 본문이 올바르지 않습니다.",
      },
    });
    expect(runAnalysisWorkerBatch).not.toHaveBeenCalled();
  });

  it("rejects body read failures before the worker executes", async () => {
    const response = await POST({
      headers: {
        get(header: string) {
          return header === "x-revis-analysis-worker-secret"
            ? "shared-secret"
            : null;
        },
      },
      text: vi.fn().mockRejectedValue(new Error("stream failed")),
    } as unknown as NextRequest);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "요청 본문이 올바르지 않습니다.",
      },
    });
    expect(runAnalysisWorkerBatch).not.toHaveBeenCalled();
  });
});
