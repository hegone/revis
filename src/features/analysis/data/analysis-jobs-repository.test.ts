import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { analysisJobsRepository } from "./analysis-jobs-repository";

const ANALYSIS_JOBS_WORKER_CONTRACT_MIGRATION_PATH = resolve(
  process.cwd(),
  "supabase/migrations/20260307114500_rev45_analysis_jobs_worker_contract.sql",
);

const BASE_ROW = {
  id: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
  work_id: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
  user_id: "3f8608dc-17ce-4219-974f-d5cb74e6f55e",
  episode_id: "8d7d7c52-ae97-4c73-9d3a-7759ed600b31",
  type: "extract_settings",
  status: "pending",
  input_params: {},
  input_hash: null,
  result: null,
  model: null,
  token_usage: null,
  error: null,
  retry_count: 0,
  max_retries: 2,
  created_at: "2026-03-07T00:00:00.000Z",
  started_at: null,
  finished_at: null,
  estimated_cost_krw: null,
} as const;

describe("analysisJobsRepository.countActiveAnalysisJobsForUser", () => {
  it("counts running jobs via exact head query", async () => {
    const statusEqFn = vi.fn().mockResolvedValue({ count: 2, error: null });
    const userEqFn = vi.fn().mockReturnValue({ eq: statusEqFn });
    const selectFn = vi.fn().mockReturnValue({ eq: userEqFn });
    const fromFn = vi.fn().mockReturnValue({ select: selectFn });

    const fakeSupabaseClient = {
      from: fromFn,
    } as unknown as Parameters<
      typeof analysisJobsRepository.countActiveAnalysisJobsForUser
    >[0];

    const count = await analysisJobsRepository.countActiveAnalysisJobsForUser(
      fakeSupabaseClient,
      BASE_ROW.user_id,
    );

    expect(fromFn).toHaveBeenCalledWith("analysis_jobs");
    expect(selectFn).toHaveBeenCalledWith("id", {
      count: "exact",
      head: true,
    });
    expect(userEqFn).toHaveBeenCalledWith("user_id", BASE_ROW.user_id);
    expect(statusEqFn).toHaveBeenCalledWith("status", "running");
    expect(count).toBe(2);
  });
});

describe("analysisJobsRepository.enqueueAnalysisJobForUser", () => {
  it("keeps extract_settings enabled in the enqueue RPC allowlist migration", () => {
    const migrationSql = readFileSync(
      ANALYSIS_JOBS_WORKER_CONTRACT_MIGRATION_PATH,
      "utf8",
    );

    expect(migrationSql).toMatch(
      /enabled_job_types TEXT\[] := ARRAY\['extract_settings'\]::TEXT\[];/,
    );
  });

  it("pins enqueue ordering to an explicit sequence instead of transaction-start created_at", () => {
    const migrationSql = readFileSync(
      ANALYSIS_JOBS_WORKER_CONTRACT_MIGRATION_PATH,
      "utf8",
    );

    expect(migrationSql).toMatch(
      /CREATE SEQUENCE IF NOT EXISTS public\.analysis_jobs_enqueue_order_seq/,
    );
    expect(migrationSql).toMatch(
      /ADD COLUMN IF NOT EXISTS enqueue_order BIGINT/,
    );
    expect(migrationSql).toMatch(
      /UPDATE public\.analysis_jobs\s+SET enqueue_order = nextval\('public\.analysis_jobs_enqueue_order_seq'\)\s+WHERE enqueue_order IS NULL;/,
    );
    expect(migrationSql).toMatch(
      /ROW_NUMBER\(\) OVER \(\s*PARTITION BY job\.user_id\s*ORDER BY job\.enqueue_order ASC\s*\) AS pending_rank/,
    );
  });

  it("requires episode_id for extract_settings jobs at the enqueue RPC boundary", () => {
    const migrationSql = readFileSync(
      ANALYSIS_JOBS_WORKER_CONTRACT_MIGRATION_PATH,
      "utf8",
    );

    expect(migrationSql).toMatch(
      /IF p_type = 'extract_settings' AND p_episode_id IS NULL THEN/,
    );
    expect(migrationSql).toMatch(
      /MESSAGE = 'analysis_job_episode_required'/,
    );
    expect(migrationSql).toMatch(
      /HINT = 'ANALYSIS_JOB_EPISODE_REQUIRED'/,
    );
  });

  it("creates pending jobs through the enqueue RPC", async () => {
    const single = vi.fn().mockResolvedValue({ data: BASE_ROW, error: null });
    const rpc = vi.fn().mockReturnValue({ single });

    const fakeSupabaseClient = {
      rpc,
    } as unknown as Parameters<
      typeof analysisJobsRepository.enqueueAnalysisJobForUser
    >[0];

    const job = await analysisJobsRepository.enqueueAnalysisJobForUser(
      fakeSupabaseClient,
      {
        userId: BASE_ROW.user_id,
        workId: BASE_ROW.work_id,
        episodeId: BASE_ROW.episode_id,
        type: "extract_settings",
      },
    );

    expect(rpc).toHaveBeenCalledWith("enqueue_analysis_job", {
      p_user_id: BASE_ROW.user_id,
      p_work_id: BASE_ROW.work_id,
      p_episode_id: BASE_ROW.episode_id,
      p_type: "extract_settings",
      p_input_params: {},
      p_input_hash: null,
      p_max_retries: 2,
    });
    expect(job).toMatchObject({
      id: BASE_ROW.id,
      workId: BASE_ROW.work_id,
      status: "pending",
    });
  });
});

describe("analysisJobsRepository.reserveAnalysisJobs", () => {
  it("reserves jobs through the worker RPC", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [
        {
          ...BASE_ROW,
          status: "running",
          started_at: "2026-03-07T00:00:01.000Z",
        },
      ],
      error: null,
    });

    const fakeSupabaseClient = {
      rpc,
    } as unknown as Parameters<
      typeof analysisJobsRepository.reserveAnalysisJobs
    >[0];

    const jobs = await analysisJobsRepository.reserveAnalysisJobs(
      fakeSupabaseClient,
      {
        batchSize: 1,
        timeoutSeconds: 120,
      },
    );

    expect(rpc).toHaveBeenCalledWith("reserve_analysis_jobs", {
      p_batch_size: 1,
      p_timeout_seconds: 120,
    });
    expect(jobs).toHaveLength(1);
    expect(jobs[0]).toMatchObject({
      id: BASE_ROW.id,
      status: "running",
    });
  });
});

describe("analysisJobsRepository.releaseReservedAnalysisJob", () => {
  it("returns untouched reserved jobs to pending without spending retry budget", async () => {
    const maybeSingle = vi.fn().mockResolvedValue({
      data: {
        ...BASE_ROW,
        status: "pending",
        started_at: null,
        error: {
          code: "ANALYSIS_JOB_BATCH_ABORTED",
          message: "batch halted",
          category: "transient",
          retryable: true,
        },
      },
      error: null,
    });
    const select = vi.fn().mockReturnValue({ maybeSingle });
    const startedAtEq = vi.fn().mockReturnValue({ select });
    const statusEq = vi.fn().mockReturnValue({ eq: startedAtEq });
    const idEq = vi.fn().mockReturnValue({ eq: statusEq });
    const update = vi.fn().mockReturnValue({ eq: idEq });
    const from = vi.fn().mockReturnValue({ update });

    const fakeSupabaseClient = {
      from,
    } as unknown as Parameters<
      typeof analysisJobsRepository.releaseReservedAnalysisJob
    >[0];

    const job = await analysisJobsRepository.releaseReservedAnalysisJob(
      fakeSupabaseClient,
      {
        jobId: BASE_ROW.id,
        startedAt: "2026-03-07T00:00:01.000Z",
        error: {
          code: "ANALYSIS_JOB_BATCH_ABORTED",
          message: "batch halted",
          category: "transient",
          retryable: true,
        },
      },
    );

    expect(from).toHaveBeenCalledWith("analysis_jobs");
    expect(update).toHaveBeenCalledWith({
      status: "pending",
      started_at: null,
      finished_at: null,
      error: {
        code: "ANALYSIS_JOB_BATCH_ABORTED",
        message: "batch halted",
        category: "transient",
        retryable: true,
      },
    });
    expect(idEq).toHaveBeenCalledWith("id", BASE_ROW.id);
    expect(statusEq).toHaveBeenCalledWith("status", "running");
    expect(startedAtEq).toHaveBeenCalledWith(
      "started_at",
      "2026-03-07T00:00:01.000Z",
    );
    expect(select).toHaveBeenCalledWith(
      "id, work_id, user_id, episode_id, type, status, input_params, input_hash, result, model, token_usage, error, retry_count, max_retries, created_at, started_at, finished_at, estimated_cost_krw",
    );
    expect(job).toMatchObject({
      id: BASE_ROW.id,
      status: "pending",
      retryCount: 0,
    });
  });
});
