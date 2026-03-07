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

  PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

  SELECT COUNT(*)
  INTO active_job_count
  FROM public.analysis_jobs
  WHERE user_id = p_user_id
    AND status = 'running';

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
    GREATEST(0, COALESCE(p_max_retries, 2))
  )
  RETURNING *
  INTO created_job;

  RETURN created_job;
END;
$$;
