CREATE SEQUENCE IF NOT EXISTS public.analysis_jobs_enqueue_order_seq;

ALTER TABLE public.analysis_jobs
  ADD COLUMN IF NOT EXISTS enqueue_order BIGINT;

ALTER SEQUENCE public.analysis_jobs_enqueue_order_seq
  OWNED BY public.analysis_jobs.enqueue_order;

ALTER TABLE public.analysis_jobs
  ALTER COLUMN enqueue_order SET DEFAULT nextval('public.analysis_jobs_enqueue_order_seq');

UPDATE public.analysis_jobs
SET enqueue_order = nextval('public.analysis_jobs_enqueue_order_seq')
WHERE enqueue_order IS NULL;

ALTER TABLE public.analysis_jobs
  ALTER COLUMN enqueue_order SET NOT NULL;

CREATE OR REPLACE FUNCTION public.enqueue_analysis_job(
  p_user_id UUID,
  p_work_id UUID,
  p_episode_id UUID DEFAULT NULL,
  p_type TEXT DEFAULT NULL,
  p_input_params JSONB DEFAULT '{}'::jsonb,
  p_input_hash TEXT DEFAULT NULL,
  p_max_retries INT DEFAULT 2
)
RETURNS public.analysis_jobs
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  active_job_count INT;
  created_job public.analysis_jobs;
  enabled_job_types TEXT[] := ARRAY['extract_settings']::TEXT[];
BEGIN
  IF auth.uid() IS NULL OR auth.uid() <> p_user_id THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'analysis_job_forbidden';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.works
    WHERE id = p_work_id
      AND user_id = p_user_id
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23503',
      MESSAGE = 'analysis_job_work_not_found';
  END IF;

  IF p_episode_id IS NOT NULL AND NOT EXISTS (
    SELECT 1
    FROM public.episodes
    WHERE id = p_episode_id
      AND work_id = p_work_id
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0001',
      MESSAGE = 'analysis_job_episode_not_found',
      DETAIL = format('episode_id=%s work_id=%s', p_episode_id, p_work_id),
      HINT = 'ANALYSIS_JOB_EPISODE_NOT_FOUND';
  END IF;

  IF p_type = 'extract_settings' AND p_episode_id IS NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0001',
      MESSAGE = 'analysis_job_episode_required',
      DETAIL = format('type=%s', p_type),
      HINT = 'ANALYSIS_JOB_EPISODE_REQUIRED';
  END IF;

  -- Keep direct RPC callers aligned with the currently deployed worker registry.
  IF p_type IS NULL OR NOT (p_type = ANY(enabled_job_types)) THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0001',
      MESSAGE = 'analysis_job_type_not_enabled',
      DETAIL = format('type=%s', COALESCE(p_type, 'null')),
      HINT = 'ANALYSIS_JOB_TYPE_NOT_ENABLED';
  END IF;

  -- Serialize extract_settings enqueue ordering with episode-scoped replacement writes so
  -- "latest enqueued job wins" cannot race against a stale replace transaction.
  IF p_type = 'extract_settings' AND p_episode_id IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(
      hashtextextended(format('extract_settings_episode:%s:%s', p_work_id, p_episode_id), 0)
    );
  END IF;

  -- Serialize per-user enqueue decisions so the active-job limit cannot race.
  PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

  SELECT COUNT(*)
  INTO active_job_count
  FROM public.analysis_jobs
  WHERE user_id = p_user_id
    AND status = 'running';

  -- Keep "2" in sync with ANALYSIS_JOB_ACTIVE_LIMIT in src/core/types/analysis-job.ts.
  IF active_job_count >= 2 THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0001',
      MESSAGE = 'analysis_job_active_limit_exceeded',
      DETAIL = format('current=%s limit=2', active_job_count),
      HINT = 'ANALYSIS_JOB_ACTIVE_LIMIT_EXCEEDED';
  END IF;

  INSERT INTO public.analysis_jobs (
    work_id,
    user_id,
    episode_id,
    type,
    status,
    input_params,
    input_hash,
    enqueue_order,
    max_retries
  )
  VALUES (
    p_work_id,
    p_user_id,
    p_episode_id,
    p_type,
    'pending',
    COALESCE(p_input_params, '{}'::jsonb),
    p_input_hash,
    nextval('public.analysis_jobs_enqueue_order_seq'),
    -- Keep "2" in sync with ANALYSIS_JOB_DEFAULT_MAX_RETRIES in src/core/types/analysis-job.ts.
    LEAST(GREATEST(0, COALESCE(p_max_retries, 2)), 2)
  )
  RETURNING *
  INTO created_job;

  RETURN created_job;
END;
$$;

CREATE OR REPLACE FUNCTION public.reserve_analysis_jobs(
  p_batch_size INT DEFAULT 5,
  p_timeout_seconds INT DEFAULT 120
)
RETURNS SETOF public.analysis_jobs
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  normalized_batch_size INT := GREATEST(1, LEAST(COALESCE(p_batch_size, 5), 5));
  normalized_timeout_seconds INT := GREATEST(1, COALESCE(p_timeout_seconds, 120));
BEGIN
  UPDATE public.analysis_jobs
  SET
    retry_count = retry_count + 1,
    status = CASE
      WHEN retry_count + 1 <= max_retries THEN 'pending'
      ELSE 'failed'
    END,
    error = jsonb_build_object(
      'code', 'JOB_TIMEOUT',
      'message', '작업 제한 시간을 초과했습니다.',
      'category', 'transient',
      'retryable', retry_count + 1 <= max_retries
    ),
    started_at = NULL,
    finished_at = CASE
      WHEN retry_count + 1 <= max_retries THEN NULL
      ELSE now()
    END
  WHERE status = 'running'
    AND started_at IS NOT NULL
    AND started_at <= now() - make_interval(secs => normalized_timeout_seconds);

  RETURN QUERY
  WITH running_counts AS (
    SELECT user_id, COUNT(*)::INT AS running_count
    FROM public.analysis_jobs
    WHERE status = 'running'
    GROUP BY user_id
  ),
  ranked_pending_jobs AS (
    SELECT
      job.id,
      job.enqueue_order,
      job.user_id,
      COALESCE(running_counts.running_count, 0) AS running_count,
      ROW_NUMBER() OVER (
        PARTITION BY job.user_id
        ORDER BY job.enqueue_order ASC
      ) AS pending_rank
    FROM public.analysis_jobs AS job
    LEFT JOIN running_counts
      ON running_counts.user_id = job.user_id
    WHERE job.status = 'pending'
  ),
  candidate_jobs AS (
    SELECT job.id
    FROM public.analysis_jobs AS job
    INNER JOIN ranked_pending_jobs
      ON ranked_pending_jobs.id = job.id
    -- Keep "2" in sync with ANALYSIS_JOB_ACTIVE_LIMIT in src/core/types/analysis-job.ts.
    WHERE ranked_pending_jobs.running_count + ranked_pending_jobs.pending_rank <= 2
    ORDER BY ranked_pending_jobs.enqueue_order ASC
    LIMIT normalized_batch_size
    FOR UPDATE OF job SKIP LOCKED
  ),
  updated_jobs AS (
    UPDATE public.analysis_jobs
    SET
      status = 'running',
      started_at = now(),
      finished_at = NULL,
      error = NULL
    WHERE id IN (SELECT id FROM candidate_jobs)
    RETURNING *
  )
  SELECT *
  FROM updated_jobs
  ORDER BY enqueue_order ASC;
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_analysis_job(
  p_job_id UUID,
  p_started_at TIMESTAMPTZ,
  p_result JSONB DEFAULT NULL,
  p_token_usage JSONB DEFAULT NULL,
  p_model TEXT DEFAULT NULL,
  p_estimated_cost_krw NUMERIC DEFAULT NULL
)
RETURNS public.analysis_jobs
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  updated_job public.analysis_jobs;
BEGIN
  UPDATE public.analysis_jobs
  SET
    status = 'completed',
    result = p_result,
    token_usage = p_token_usage,
    model = p_model,
    estimated_cost_krw = p_estimated_cost_krw,
    finished_at = now()
  WHERE id = p_job_id
    AND status = 'running'
    AND started_at = p_started_at
  RETURNING *
  INTO updated_job;

  RETURN updated_job;
END;
$$;

CREATE OR REPLACE FUNCTION public.fail_analysis_job(
  p_job_id UUID,
  p_started_at TIMESTAMPTZ,
  p_error JSONB,
  p_retryable BOOLEAN DEFAULT FALSE
)
RETURNS public.analysis_jobs
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  current_job public.analysis_jobs;
  updated_job public.analysis_jobs;
  next_retry_count INT;
  should_retry BOOLEAN;
BEGIN
  SELECT *
  INTO current_job
  FROM public.analysis_jobs
  WHERE id = p_job_id
    AND status = 'running'
    AND started_at = p_started_at
  FOR UPDATE;

  IF current_job.id IS NULL THEN
    RETURN NULL;
  END IF;

  next_retry_count := current_job.retry_count + 1;
  should_retry := p_retryable AND next_retry_count <= current_job.max_retries;

  UPDATE public.analysis_jobs
  SET
    retry_count = next_retry_count,
    status = CASE
      WHEN should_retry THEN 'pending'
      ELSE 'failed'
    END,
    error = p_error,
    started_at = NULL,
    finished_at = CASE
      WHEN should_retry THEN NULL
      ELSE now()
    END
  WHERE id = current_job.id
  RETURNING *
  INTO updated_job;

  RETURN updated_job;
END;
$$;

GRANT EXECUTE ON FUNCTION public.enqueue_analysis_job(UUID, UUID, UUID, TEXT, JSONB, TEXT, INT) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.reserve_analysis_jobs(INT, INT) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.complete_analysis_job(UUID, TIMESTAMPTZ, JSONB, JSONB, TEXT, NUMERIC) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fail_analysis_job(UUID, TIMESTAMPTZ, JSONB, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_analysis_jobs(INT, INT) TO service_role;
GRANT EXECUTE ON FUNCTION public.complete_analysis_job(UUID, TIMESTAMPTZ, JSONB, JSONB, TEXT, NUMERIC) TO service_role;
GRANT EXECUTE ON FUNCTION public.fail_analysis_job(UUID, TIMESTAMPTZ, JSONB, BOOLEAN) TO service_role;
