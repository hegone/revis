DROP FUNCTION IF EXISTS public.create_proofread_job_if_slot_available(UUID, UUID, JSONB, TEXT);

CREATE OR REPLACE FUNCTION public.create_proofread_job_if_slot_available(
  p_work_id UUID,
  p_episode_id UUID,
  p_input_params JSONB,
  p_input_hash TEXT
)
RETURNS TABLE (
  result_code TEXT,
  id UUID,
  work_id UUID,
  user_id UUID,
  episode_id UUID,
  type TEXT,
  status TEXT,
  input_params JSONB,
  input_hash TEXT,
  result JSONB,
  model TEXT,
  token_usage JSONB,
  error JSONB,
  retry_count INT,
  max_retries INT,
  created_at TIMESTAMPTZ,
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  estimated_cost_krw NUMERIC
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  active_job_count INT;
BEGIN
  -- Serialize proofread-job reservation per user so the cap check and insert happen atomically.
  PERFORM 1
    FROM public.users
   WHERE id = auth.uid()
   FOR UPDATE;

  SELECT COUNT(*)
    INTO active_job_count
    FROM public.analysis_jobs AS job
   WHERE job.user_id = auth.uid()
     AND job.status IN ('pending', 'running');

  IF active_job_count >= 2 THEN
    RETURN QUERY
    SELECT
      'concurrent_limit_exceeded'::TEXT,
      NULL::UUID,
      NULL::UUID,
      NULL::UUID,
      NULL::UUID,
      NULL::TEXT,
      NULL::TEXT,
      NULL::JSONB,
      NULL::TEXT,
      NULL::JSONB,
      NULL::TEXT,
      NULL::JSONB,
      NULL::JSONB,
      NULL::INT,
      NULL::INT,
      NULL::TIMESTAMPTZ,
      NULL::TIMESTAMPTZ,
      NULL::TIMESTAMPTZ,
      NULL::NUMERIC;
    RETURN;
  END IF;

  RETURN QUERY
  INSERT INTO public.analysis_jobs (
    work_id,
    user_id,
    episode_id,
    type,
    status,
    input_params,
    input_hash
  )
  VALUES (
    p_work_id,
    auth.uid(),
    p_episode_id,
    'proofread',
    'pending',
    p_input_params,
    p_input_hash
  )
  RETURNING
    'created'::TEXT,
    analysis_jobs.id,
    analysis_jobs.work_id,
    analysis_jobs.user_id,
    analysis_jobs.episode_id,
    analysis_jobs.type,
    analysis_jobs.status,
    analysis_jobs.input_params,
    analysis_jobs.input_hash,
    analysis_jobs.result,
    analysis_jobs.model,
    analysis_jobs.token_usage,
    analysis_jobs.error,
    analysis_jobs.retry_count,
    analysis_jobs.max_retries,
    analysis_jobs.created_at,
    analysis_jobs.started_at,
    analysis_jobs.finished_at,
    analysis_jobs.estimated_cost_krw;
END;
$$;
