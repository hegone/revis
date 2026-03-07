import { beforeEach, describe, expect, it, vi } from "vitest";
import { RepositoryError } from "@/core/db/repository-error";
import {
  classifyAnalysisJobFailure,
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
  episodeId: "8d7d7c52-ae97-4c73-9d3a-7759ed600b31",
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
    releaseReservedAnalysisJob: vi.fn(),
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

  it("forwards episodeId when enqueueing extract_settings jobs", async () => {
    vi.mocked(
      analysisJobsRepository.countActiveAnalysisJobsForUser,
    ).mockResolvedValue(0);
    vi.mocked(analysisJobsRepository.enqueueAnalysisJobForUser).mockResolvedValue(
      {
        ...baseJob,
        status: "pending",
        startedAt: null,
      },
    );

    const result = await enqueueAnalysisJobForUser(
      {
        workId: baseJob.workId,
        episodeId: baseJob.episodeId,
        type: "extract_settings",
      },
      {
        supabaseClient: {} as never,
        user,
        analysisJobsRepository,
        handlers,
      },
    );

    expect(analysisJobsRepository.enqueueAnalysisJobForUser).toHaveBeenCalledWith(
      {} as never,
      {
        userId: user.id,
        workId: baseJob.workId,
        episodeId: baseJob.episodeId,
        type: "extract_settings",
        inputParams: undefined,
        inputHash: undefined,
      },
    );
    expect(result).toEqual({
      success: true,
      data: {
        job: {
          ...baseJob,
          status: "pending",
          startedAt: null,
        },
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

  it("requeues jobs when completion storage fails but retry budget remains", async () => {
    vi.mocked(analysisJobsRepository.reserveAnalysisJobs).mockResolvedValue([
      baseJob,
    ]);
    vi.mocked(
      analysisJobsRepository.completeReservedAnalysisJob,
    ).mockRejectedValueOnce(new Error("db unavailable"));
    vi.mocked(
      analysisJobsRepository.failReservedAnalysisJob,
    ).mockResolvedValueOnce({
      ...baseJob,
      status: "pending",
      retryCount: 1,
      startedAt: null,
      error: {
        code: "ANALYSIS_JOB_FINALIZATION_FAILED",
        message: "분석 잡 완료 상태를 저장하지 못했습니다.",
        category: "transient",
        retryable: true,
      },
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
        completedCount: 0,
        failedCount: 0,
        retriedCount: 1,
        jobs: [
          {
            jobId: baseJob.id,
            type: baseJob.type,
            status: "pending",
            errorCode: "ANALYSIS_JOB_FINALIZATION_FAILED",
          },
        ],
      },
    });
  });

  it("treats OPENAI_API_ERROR_408 failures as retryable transient errors", () => {
    expect(
      classifyAnalysisJobFailure(
        new Error("OPENAI_API_ERROR_408: OpenAI embedding request timed out"),
      ),
    ).toEqual({
      code: "OPENAI_API_ERROR_408",
      message: "OPENAI_API_ERROR_408: OpenAI embedding request timed out",
      category: "transient",
      retryable: true,
    });
  });

  it("halts new dispatches and requeues untouched jobs when fail transition logging throws", async () => {
    const secondJob = {
      ...baseJob,
      id: "01972b2b-2f21-4e82-82fe-9c0d25901b8e",
      createdAt: "2026-03-07T00:00:02.000Z",
      startedAt: "2026-03-07T00:00:03.000Z",
    };

    vi.mocked(analysisJobsRepository.reserveAnalysisJobs).mockResolvedValue([
      baseJob,
      secondJob,
    ]);
    vi.mocked(
      analysisJobsRepository.failReservedAnalysisJob,
    ).mockRejectedValueOnce(new Error("db unavailable"));
    vi.mocked(
      analysisJobsRepository.releaseReservedAnalysisJob,
    ).mockResolvedValueOnce({
        ...secondJob,
        status: "pending",
        retryCount: 0,
        startedAt: null,
        error: {
          code: "ANALYSIS_JOB_BATCH_ABORTED",
          message: "다른 작업 상태 전환 저장에 실패해 이번 배치를 중단했습니다.",
          category: "transient",
          retryable: true,
        },
      });
    const dispatchAnalysisJob = vi
      .fn()
      .mockRejectedValueOnce(new Error("OPENAI_TIMEOUT"))
      .mockResolvedValueOnce({
        success: true,
        completion: {
          resultSummary: { suggestions: 1 },
        },
      });

    const result = await runAnalysisWorkerBatch(
      { batchSize: 2 },
      {
        supabaseClient: {} as never,
        analysisJobsRepository,
        dispatchAnalysisJob,
      },
    );

    expect(result).toEqual({
      success: true,
      data: {
        reservedCount: 2,
        completedCount: 0,
        failedCount: 1,
        retriedCount: 0,
        jobs: [
          {
            jobId: baseJob.id,
            type: baseJob.type,
            status: "lease_expired",
            errorCode: "OPENAI_TIMEOUT",
          },
          {
            jobId: secondJob.id,
            type: secondJob.type,
            status: "pending",
            errorCode: "ANALYSIS_JOB_BATCH_ABORTED",
          },
        ],
      },
    });
    expect(dispatchAnalysisJob).toHaveBeenCalledTimes(1);
    expect(
      analysisJobsRepository.completeReservedAnalysisJob,
    ).not.toHaveBeenCalled();
  });
});
