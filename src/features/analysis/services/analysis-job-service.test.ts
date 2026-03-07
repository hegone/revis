import { beforeEach, describe, expect, it, vi } from "vitest";
import { RepositoryError } from "@/core/db/repository-error";
import {
  enqueueAnalysisJobForUser,
  getAnalysisJobForUser,
  runAnalysisWorkerBatch,
} from "./analysis-job-service";

const user = {
  id: "3f8608dc-17ce-4219-974f-d5cb74e6f55e",
  email: "author@example.com",
};

const baseJob = {
  id: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
  workId: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
  userId: user.id,
  episodeId: null,
  type: "extract_settings",
  status: "running",
  inputParams: {},
  inputHash: null,
  resultSummary: null,
  model: null,
  tokenUsage: null,
  error: null,
  retryCount: 0,
  maxRetries: 2,
  createdAt: "2026-03-07T00:00:00.000Z",
  startedAt: "2026-03-07T00:00:01.000Z",
  finishedAt: null,
  estimatedCostKrw: null,
} as const;

describe("analysis job service", () => {
  const handlers = {
    extract_settings: vi.fn(),
  };

  const analysisJobsRepository = {
    countActiveAnalysisJobsForUser: vi.fn(),
    enqueueAnalysisJobForUser: vi.fn(),
    getAnalysisJobByIdForUser: vi.fn(),
    reserveAnalysisJobs: vi.fn(),
    completeReservedAnalysisJob: vi.fn(),
    failReservedAnalysisJob: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns ACTIVE_JOB_LIMIT_EXCEEDED when the user already has two active jobs", async () => {
    vi.mocked(
      analysisJobsRepository.countActiveAnalysisJobsForUser,
    ).mockResolvedValue(2);

    const result = await enqueueAnalysisJobForUser(
      {
        workId: baseJob.workId,
        type: "extract_settings",
      },
      {
        supabaseClient: {} as never,
        user,
        analysisJobsRepository,
        handlers,
      },
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "ACTIVE_JOB_LIMIT_EXCEEDED",
        message: "동시에 처리 중인 분석 작업은 2개까지 가능합니다.",
        details: {
          limit: 2,
        },
      },
    });
  });

  it("maps enqueue races to ACTIVE_JOB_LIMIT_EXCEEDED", async () => {
    vi.mocked(
      analysisJobsRepository.countActiveAnalysisJobsForUser,
    ).mockResolvedValue(0);
    vi.mocked(
      analysisJobsRepository.enqueueAnalysisJobForUser,
    ).mockRejectedValue(
      new RepositoryError(
        "ANALYSIS_JOB_ENQUEUE_FAILED",
        "enqueue failed",
        "P0001",
        { hint: "ANALYSIS_JOB_ACTIVE_LIMIT_EXCEEDED" },
      ),
    );

    const result = await enqueueAnalysisJobForUser(
      {
        workId: baseJob.workId,
        type: "extract_settings",
      },
      {
        supabaseClient: {} as never,
        user,
        analysisJobsRepository,
        handlers,
      },
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "ACTIVE_JOB_LIMIT_EXCEEDED",
        message: "동시에 처리 중인 분석 작업은 2개까지 가능합니다.",
        details: {
          limit: 2,
        },
      },
    });
  });

  it("returns NOT_FOUND when the owned job does not exist", async () => {
    vi.mocked(
      analysisJobsRepository.getAnalysisJobByIdForUser,
    ).mockResolvedValue(null);

    const result = await getAnalysisJobForUser(
      { jobId: baseJob.id },
      {
        supabaseClient: {} as never,
        user,
        analysisJobsRepository,
      },
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "분석 잡을 찾을 수 없습니다.",
      },
    });
  });

  it("rejects enqueue requests for unsupported job types before writing", async () => {
    const result = await enqueueAnalysisJobForUser(
      {
        workId: baseJob.workId,
        type: "extract_settings",
      },
      {
        supabaseClient: {} as never,
        user,
        analysisJobsRepository,
      },
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "UNSUPPORTED_ANALYSIS_JOB_TYPE",
        message: "아직 지원하지 않는 분석 작업입니다.",
        details: {
          type: "extract_settings",
        },
      },
    });
    expect(
      analysisJobsRepository.countActiveAnalysisJobsForUser,
    ).not.toHaveBeenCalled();
  });

  it("maps SQL type gates back to UNSUPPORTED_ANALYSIS_JOB_TYPE", async () => {
    vi.mocked(
      analysisJobsRepository.countActiveAnalysisJobsForUser,
    ).mockResolvedValue(0);
    vi.mocked(
      analysisJobsRepository.enqueueAnalysisJobForUser,
    ).mockRejectedValue(
      new RepositoryError(
        "ANALYSIS_JOB_ENQUEUE_FAILED",
        "enqueue failed",
        "P0001",
        {
          hint: "ANALYSIS_JOB_TYPE_NOT_ENABLED",
          details: "type=extract_settings",
        },
      ),
    );

    const result = await enqueueAnalysisJobForUser(
      {
        workId: baseJob.workId,
        type: "extract_settings",
      },
      {
        supabaseClient: {} as never,
        user,
        analysisJobsRepository,
        handlers,
      },
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "UNSUPPORTED_ANALYSIS_JOB_TYPE",
        message: "아직 지원하지 않는 분석 작업입니다.",
        details: {
          type: "extract_settings",
        },
      },
    });
  });

  it("maps SQL episode ownership failures to NOT_FOUND", async () => {
    vi.mocked(
      analysisJobsRepository.countActiveAnalysisJobsForUser,
    ).mockResolvedValue(0);
    vi.mocked(
      analysisJobsRepository.enqueueAnalysisJobForUser,
    ).mockRejectedValue(
      new RepositoryError(
        "ANALYSIS_JOB_ENQUEUE_FAILED",
        "enqueue failed",
        "P0001",
        {
          hint: "ANALYSIS_JOB_EPISODE_NOT_FOUND",
        },
      ),
    );

    const result = await enqueueAnalysisJobForUser(
      {
        workId: baseJob.workId,
        episodeId: "8d7d7c52-ae97-4c73-9d3a-7759ed600b31",
        type: "extract_settings",
      },
      {
        supabaseClient: {} as never,
        user,
        analysisJobsRepository,
        handlers,
      },
    );

    expect(result).toEqual({
      success: false,
      error: {
        code: "NOT_FOUND",
        message: "회차를 찾을 수 없습니다.",
      },
    });
  });

  it("completes reserved jobs when the dispatcher succeeds", async () => {
    vi.mocked(analysisJobsRepository.reserveAnalysisJobs).mockResolvedValue([
      baseJob,
    ]);
    vi.mocked(
      analysisJobsRepository.completeReservedAnalysisJob,
    ).mockResolvedValue({
      ...baseJob,
      status: "completed",
      finishedAt: "2026-03-07T00:00:10.000Z",
      resultSummary: { suggestions: 3 },
    });

    const result = await runAnalysisWorkerBatch(
      { batchSize: 1 },
      {
        supabaseClient: {} as never,
        analysisJobsRepository,
        dispatchAnalysisJob: vi.fn().mockResolvedValue({
          success: true,
          completion: {
            resultSummary: { suggestions: 3 },
          },
        }),
      },
    );

    expect(result).toEqual({
      success: true,
      data: {
        reservedCount: 1,
        completedCount: 1,
        failedCount: 0,
        retriedCount: 0,
        jobs: [
          {
            jobId: baseJob.id,
            type: baseJob.type,
            status: "completed",
          },
        ],
      },
    });
  });

  it("requeues transient worker failures while retries remain", async () => {
    vi.mocked(analysisJobsRepository.reserveAnalysisJobs).mockResolvedValue([
      baseJob,
    ]);
    vi.mocked(
      analysisJobsRepository.failReservedAnalysisJob,
    ).mockResolvedValue({
      ...baseJob,
      status: "pending",
      retryCount: 1,
      error: {
        code: "OPENAI_TIMEOUT",
        message: "OPENAI_TIMEOUT",
        category: "transient",
        retryable: true,
      },
      startedAt: null,
    });

    const result = await runAnalysisWorkerBatch(
      { batchSize: 1 },
      {
        supabaseClient: {} as never,
        analysisJobsRepository,
        dispatchAnalysisJob: vi
          .fn()
          .mockRejectedValue(new Error("OPENAI_TIMEOUT")),
      },
    );

    expect(result).toEqual({
      success: true,
      data: {
        reservedCount: 1,
        completedCount: 0,
        failedCount: 0,
        retriedCount: 1,
        jobs: [
          {
            jobId: baseJob.id,
            type: baseJob.type,
            status: "pending",
            errorCode: "OPENAI_TIMEOUT",
          },
        ],
      },
    });
  });
});
