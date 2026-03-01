DROP FUNCTION IF EXISTS public.get_episode_stats_by_work_ids(UUID[]);

CREATE OR REPLACE FUNCTION public.get_episode_stats_by_work_ids(
  input_work_ids UUID[]
)
RETURNS TABLE (
  work_id UUID,
  episode_count INT,
  char_count INT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    episode.work_id,
    COUNT(*)::INT AS episode_count,
    COALESCE(SUM(episode.char_count), 0)::INT AS char_count
  FROM public.episodes AS episode
  WHERE episode.work_id = ANY(input_work_ids)
  GROUP BY episode.work_id;
$$;
