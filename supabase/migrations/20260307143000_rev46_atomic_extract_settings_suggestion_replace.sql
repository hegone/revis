CREATE OR REPLACE FUNCTION public.replace_pending_extract_settings_suggestions_for_episode(
  p_work_id UUID,
  p_job_id UUID,
  p_episode_id UUID,
  p_suggestions JSONB DEFAULT '[]'::jsonb
)
RETURNS SETOF public.codex_suggestions
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  normalized_suggestions JSONB := COALESCE(p_suggestions, '[]'::jsonb);
  current_job_enqueue_order BIGINT;
BEGIN
  IF jsonb_typeof(normalized_suggestions) <> 'array' THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'extract_settings_suggestions_invalid_payload';
  END IF;

  -- Serialize extract_settings enqueue/replace decisions per episode so the latest-job
  -- predicate and the subsequent delete/insert share one episode-local ordering.
  PERFORM pg_advisory_xact_lock(
    hashtextextended(format('extract_settings_episode:%s:%s', p_work_id, p_episode_id), 0)
  );

  -- Serialize replace runs per episode so reruns cannot interleave delete/insert.
  PERFORM 1
    FROM public.episodes
   WHERE work_id = p_work_id
     AND id = p_episode_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0001',
      MESSAGE = 'episode_not_found';
  END IF;

  SELECT enqueue_order
    INTO current_job_enqueue_order
    FROM public.analysis_jobs
   WHERE id = p_job_id
     AND work_id = p_work_id
     AND episode_id = p_episode_id
     AND type = 'extract_settings';

  IF current_job_enqueue_order IS NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0001',
      MESSAGE = 'analysis_job_not_found_or_invalid';
  END IF;

  -- Policy: latest enqueued extract_settings job wins for an episode. Once a newer rerun
  -- exists, older jobs must no-op instead of reviving stale pending suggestions, even if
  -- the newer run later fails or is cancelled. A fresh rerun should create the next set.
  -- enqueue_order is the source of truth here because analysis_jobs.created_at is tied to
  -- transaction start time, which can invert enqueue order across waiting transactions.
  IF EXISTS (
    SELECT 1
      FROM public.analysis_jobs AS newer_job
     WHERE newer_job.work_id = p_work_id
       AND newer_job.episode_id = p_episode_id
       AND newer_job.type = 'extract_settings'
       AND newer_job.enqueue_order > current_job_enqueue_order
  ) THEN
    RETURN;
  END IF;

  IF EXISTS (
    SELECT 1
      FROM jsonb_to_recordset(normalized_suggestions) AS incoming(
        "suggestionType" TEXT,
        category TEXT,
        "targetEntryId" UUID,
        "suggestedData" JSONB,
        reasoning TEXT
      )
     WHERE incoming."suggestionType" IS NULL
        OR incoming."suggestionType" NOT IN ('new_entry', 'update_entry')
        OR incoming.category IS NULL
        OR incoming."suggestedData" IS NULL
        OR jsonb_typeof(incoming."suggestedData") <> 'object'
        OR (
          incoming."suggestionType" = 'update_entry'
          AND incoming."targetEntryId" IS NULL
        )
        OR (
          incoming."suggestionType" = 'new_entry'
          AND incoming."targetEntryId" IS NOT NULL
        )
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'extract_settings_suggestions_invalid_payload';
  END IF;

  DELETE FROM public.codex_suggestions AS suggestion
   WHERE suggestion.work_id = p_work_id
     AND suggestion.episode_id = p_episode_id
     AND suggestion.status = 'pending'
     AND suggestion.suggestion_type IN ('new_entry', 'update_entry');

  RETURN QUERY
  WITH incoming_suggestions AS (
    SELECT
      incoming."suggestionType" AS suggestion_type,
      incoming.category,
      incoming."targetEntryId" AS target_entry_id,
      incoming."suggestedData" AS suggested_data,
      incoming.reasoning
      FROM jsonb_to_recordset(normalized_suggestions) AS incoming(
        "suggestionType" TEXT,
        category TEXT,
        "targetEntryId" UUID,
        "suggestedData" JSONB,
        reasoning TEXT
      )
  ),
  inserted_suggestions AS (
    INSERT INTO public.codex_suggestions (
      work_id,
      job_id,
      episode_id,
      suggestion_type,
      category,
      target_entry_id,
      suggested_data,
      reasoning,
      status
    )
    SELECT
      p_work_id,
      p_job_id,
      p_episode_id,
      incoming_suggestions.suggestion_type,
      incoming_suggestions.category,
      incoming_suggestions.target_entry_id,
      incoming_suggestions.suggested_data,
      incoming_suggestions.reasoning,
      'pending'
      FROM incoming_suggestions
    RETURNING *
  )
  SELECT *
    FROM inserted_suggestions
   ORDER BY created_at ASC, id ASC;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.replace_pending_extract_settings_suggestions_for_episode(UUID, UUID, UUID, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.replace_pending_extract_settings_suggestions_for_episode(UUID, UUID, UUID, JSONB) TO service_role;
