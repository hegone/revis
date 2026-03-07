import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { codexSuggestionsRepository } from "./codex-suggestions-repository";

const ANALYSIS_JOBS_WORKER_CONTRACT_MIGRATION_PATH = resolve(
  process.cwd(),
  "supabase/migrations/20260307114500_rev45_analysis_jobs_worker_contract.sql",
);
const EXTRACT_SETTINGS_REPLACE_MIGRATION_PATH = resolve(
  process.cwd(),
  "supabase/migrations/20260307143000_rev46_atomic_extract_settings_suggestion_replace.sql",
);
const EXTRACT_SETTINGS_EPISODE_LOCK_PATTERN =
  /pg_advisory_xact_lock\(\s*hashtextextended\(format\('extract_settings_episode:%s:%s', p_work_id, p_episode_id\), 0\)\s*\)/;

const BASE_ROW = {
  id: "5f8f3831-58b8-4940-b789-4fa0c9f8d4ef",
  work_id: "ecafba6f-f6a4-412c-a507-9de05804d6dc",
  job_id: "a4b318a7-245e-42cf-8aca-84f640f9b9c4",
  episode_id: "8d7d7c52-ae97-4c73-9d3a-7759ed600b31",
  suggestion_type: "update_entry",
  category: "character",
  target_entry_id: "11111111-1111-4111-8111-111111111111",
  suggested_data: {
    lastEpisode: 12,
    sourceParagraphs: [
      {
        paragraphIndex: 0,
        excerpt: "김도현은 검을 뽑았다.",
      },
    ],
  },
  reasoning: "기존 캐릭터 재등장",
  status: "pending",
  resolved_at: null,
  created_at: "2026-03-07T00:00:00.000Z",
} as const;

describe("codexSuggestionsRepository.replacePendingExtractSettingsSuggestionsForEpisode", () => {
  it("keeps enqueue and replace migrations on the same episode advisory lock key", () => {
    const enqueueSql = readFileSync(
      ANALYSIS_JOBS_WORKER_CONTRACT_MIGRATION_PATH,
      "utf8",
    );
    const replaceSql = readFileSync(
      EXTRACT_SETTINGS_REPLACE_MIGRATION_PATH,
      "utf8",
    );

    expect(enqueueSql).toMatch(EXTRACT_SETTINGS_EPISODE_LOCK_PATTERN);
    expect(replaceSql).toMatch(EXTRACT_SETTINGS_EPISODE_LOCK_PATTERN);
  });

  it("orders stale-job replacement checks by enqueue_order instead of created_at", () => {
    const replaceSql = readFileSync(
      EXTRACT_SETTINGS_REPLACE_MIGRATION_PATH,
      "utf8",
    );

    expect(replaceSql).toMatch(
      /current_job_enqueue_order BIGINT/,
    );
    expect(replaceSql).toMatch(
      /SELECT enqueue_order\s+INTO current_job_enqueue_order/,
    );
    expect(replaceSql).toMatch(
      /newer_job\.enqueue_order > current_job_enqueue_order/,
    );
  });

  it("keeps the internal replace RPC executable only by the worker role", () => {
    const replaceSql = readFileSync(
      EXTRACT_SETTINGS_REPLACE_MIGRATION_PATH,
      "utf8",
    );

    expect(replaceSql).toMatch(
      /REVOKE EXECUTE ON FUNCTION public\.replace_pending_extract_settings_suggestions_for_episode\(UUID, UUID, UUID, JSONB\) FROM PUBLIC, anon, authenticated;/,
    );
    expect(replaceSql).toMatch(
      /GRANT EXECUTE ON FUNCTION public\.replace_pending_extract_settings_suggestions_for_episode\(UUID, UUID, UUID, JSONB\) TO service_role;/,
    );
  });

  it("replaces pending extract-settings suggestions through one RPC call", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [BASE_ROW],
      error: null,
    });

    const fakeSupabaseClient = {
      rpc,
    } as unknown as Parameters<
      typeof codexSuggestionsRepository.replacePendingExtractSettingsSuggestionsForEpisode
    >[0];

    const suggestions =
      await codexSuggestionsRepository.replacePendingExtractSettingsSuggestionsForEpisode(
        fakeSupabaseClient,
        {
          workId: BASE_ROW.work_id,
          jobId: BASE_ROW.job_id,
          episodeId: BASE_ROW.episode_id,
          suggestions: [
            {
              suggestionType: "update_entry",
              category: "character",
              targetEntryId: BASE_ROW.target_entry_id,
              suggestedData: BASE_ROW.suggested_data,
              reasoning: BASE_ROW.reasoning,
            },
          ],
        },
      );

    expect(rpc).toHaveBeenCalledWith(
      "replace_pending_extract_settings_suggestions_for_episode",
      {
        p_work_id: BASE_ROW.work_id,
        p_job_id: BASE_ROW.job_id,
        p_episode_id: BASE_ROW.episode_id,
        p_suggestions: [
          {
            suggestionType: "update_entry",
            category: "character",
            targetEntryId: BASE_ROW.target_entry_id,
            suggestedData: BASE_ROW.suggested_data,
            reasoning: BASE_ROW.reasoning,
          },
        ],
      },
    );
    expect(suggestions).toEqual([
      {
        id: BASE_ROW.id,
        workId: BASE_ROW.work_id,
        jobId: BASE_ROW.job_id,
        episodeId: BASE_ROW.episode_id,
        suggestionType: "update_entry",
        category: "character",
        targetEntryId: BASE_ROW.target_entry_id,
        suggestedData: BASE_ROW.suggested_data,
        reasoning: BASE_ROW.reasoning,
        status: "pending",
        resolvedAt: null,
        createdAt: BASE_ROW.created_at,
      },
    ]);
  });

  it("treats stale-job no-op RPC responses as an empty replacement result", async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: [],
      error: null,
    });

    const fakeSupabaseClient = {
      rpc,
    } as unknown as Parameters<
      typeof codexSuggestionsRepository.replacePendingExtractSettingsSuggestionsForEpisode
    >[0];

    const suggestions =
      await codexSuggestionsRepository.replacePendingExtractSettingsSuggestionsForEpisode(
        fakeSupabaseClient,
        {
          workId: BASE_ROW.work_id,
          jobId: BASE_ROW.job_id,
          episodeId: BASE_ROW.episode_id,
          suggestions: [],
        },
      );

    expect(suggestions).toEqual([]);
  });
});
