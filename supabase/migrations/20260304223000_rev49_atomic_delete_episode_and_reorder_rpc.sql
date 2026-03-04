CREATE OR REPLACE FUNCTION public.delete_episode_and_reorder_work_episodes(
  p_work_id UUID,
  p_episode_id UUID
)
RETURNS SETOF public.episodes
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
    PERFORM 1
      FROM public.reorder_work_episodes(p_work_id, remaining_episode_ids);
  END IF;

  RETURN QUERY
  SELECT episode.*
    FROM public.episodes AS episode
   WHERE episode.work_id = p_work_id
   ORDER BY episode.episode_number, episode.id;
END;
$$;
