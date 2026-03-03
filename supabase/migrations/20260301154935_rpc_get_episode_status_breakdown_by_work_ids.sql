CREATE OR REPLACE FUNCTION public.get_episode_status_breakdown_by_work_ids(
  input_work_ids UUID[]
)
RETURNS TABLE (
  work_id UUID,
  status TEXT,
  episode_count INT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    e.work_id,
    e.status::TEXT,
    COUNT(*)::INT AS episode_count
  FROM public.episodes AS e
  WHERE e.work_id = ANY(input_work_ids)
  GROUP BY e.work_id, e.status;
$$;;
