DROP FUNCTION IF EXISTS public.autosave_episode_for_work(UUID, UUID, JSONB, TEXT, INT, INT, INT, INT);

CREATE OR REPLACE FUNCTION public.autosave_episode_for_work(
  p_work_id UUID,
  p_episode_id UUID,
  p_content_json JSONB,
  p_content_text TEXT,
  p_char_count INT,
  p_char_count_with_spaces INT,
  p_writing_time_delta_seconds INT,
  p_client_version INT
)
RETURNS TABLE (
  result_code TEXT,
  saved_at TIMESTAMPTZ,
  version INT
)
LANGUAGE sql
SECURITY INVOKER
SET search_path = public
AS $$
  WITH accessible_work AS (
    SELECT work.id
    FROM public.works AS work
    WHERE work.id = p_work_id
      AND work.user_id = auth.uid()
      AND work.status <> 'archived'
  ),
  target_episode AS (
    SELECT episode.id, episode.version
    FROM public.episodes AS episode
    JOIN accessible_work ON accessible_work.id = episode.work_id
    WHERE episode.id = p_episode_id
      AND episode.work_id = p_work_id
  ),
  updated_episode AS (
    UPDATE public.episodes AS episode
    SET
      content_json = p_content_json,
      content_text = p_content_text,
      char_count = GREATEST(0, p_char_count),
      char_count_with_spaces = GREATEST(0, p_char_count_with_spaces),
      writing_time_seconds = GREATEST(
        0,
        episode.writing_time_seconds + GREATEST(0, p_writing_time_delta_seconds)
      ),
      version = episode.version + 1
    FROM target_episode
    WHERE episode.id = target_episode.id
      AND episode.version = p_client_version
    RETURNING episode.updated_at, episode.version
  )
  SELECT
    CASE
      WHEN EXISTS (SELECT 1 FROM updated_episode) THEN 'saved'
      WHEN NOT EXISTS (SELECT 1 FROM accessible_work) THEN 'work_not_found'
      WHEN NOT EXISTS (SELECT 1 FROM target_episode) THEN 'episode_not_found'
      ELSE 'concurrent_update'
    END AS result_code,
    (SELECT updated_at FROM updated_episode LIMIT 1) AS saved_at,
    (SELECT version FROM updated_episode LIMIT 1) AS version;
$$;
