CREATE OR REPLACE FUNCTION public.delete_episode_and_reorder_work_episodes(
  p_work_id UUID,
  p_episode_id UUID
)
RETURNS TABLE (
  id UUID,
  work_id UUID,
  episode_number INT,
  episode_type TEXT,
  title TEXT,
  char_count INT,
  char_count_with_spaces INT,
  status TEXT,
  writing_time_seconds INT,
  version INT,
  last_snapshot_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  remaining_episode_ids UUID[];
BEGIN
  -- Lock episode rows first to keep the same lock order as reorder RPC.
  PERFORM 1
    FROM public.episodes
   WHERE work_id = p_work_id
   FOR UPDATE;

  -- Serialize delete+reorder against other episode mutations on this work.
  PERFORM 1
    FROM public.works
   WHERE id = p_work_id
   FOR UPDATE;

  DELETE FROM public.episodes AS episode
   WHERE episode.work_id = p_work_id
     AND episode.id = p_episode_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0001',
      MESSAGE = 'episode_not_found';
  END IF;

  SELECT array_agg(episode.id ORDER BY episode.episode_number, episode.id)
    INTO remaining_episode_ids
    FROM public.episodes AS episode
   WHERE episode.work_id = p_work_id;

  IF COALESCE(array_length(remaining_episode_ids, 1), 0) > 0 THEN
    -- Keep the canonical numbering logic in one place. This function re-locks the
    -- same rows internally, which is harmless inside the current transaction.
    PERFORM 1
      FROM public.reorder_work_episodes(p_work_id, remaining_episode_ids);
  END IF;

  RETURN QUERY
  SELECT
    episode.id,
    episode.work_id,
    episode.episode_number,
    episode.episode_type,
    episode.title,
    episode.char_count,
    episode.char_count_with_spaces,
    episode.status,
    episode.writing_time_seconds,
    episode.version,
    episode.last_snapshot_at,
    episode.created_at,
    episode.updated_at
    FROM public.episodes AS episode
   WHERE episode.work_id = p_work_id
   ORDER BY episode.episode_number, episode.id;
END;
$$;
