CREATE OR REPLACE FUNCTION public.reorder_work_episodes(
  p_work_id UUID,
  p_episode_ids UUID[]
)
RETURNS SETOF public.episodes
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  existing_episode_count INT;
  provided_episode_count INT;
  distinct_episode_count INT;
  matched_episode_count INT;
  has_zero_episode BOOLEAN;
  max_episode_number INT;
  temporary_base BIGINT;
BEGIN
  provided_episode_count := COALESCE(array_length(p_episode_ids, 1), 0);

  IF provided_episode_count = 0 THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'episode_ids must not be empty';
  END IF;

  -- Lock current episode rows so deletes/updates cannot interleave with reorder.
  -- Locking episodes first keeps lock order consistent with episode mutations
  -- that lock an episode row and then check the parent work (avoids deadlocks).
  PERFORM 1
    FROM public.episodes
   WHERE work_id = p_work_id
   FOR UPDATE;

  -- Serialize reorder with concurrent episode writes for the same work.
  PERFORM 1
    FROM public.works
   WHERE id = p_work_id
   FOR UPDATE;

  SELECT COUNT(*)
    INTO existing_episode_count
    FROM public.episodes
   WHERE work_id = p_work_id;

  IF existing_episode_count = 0 THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0001',
      MESSAGE = 'no episodes found for work';
  END IF;

  SELECT COUNT(DISTINCT input_ids.episode_id)
    INTO distinct_episode_count
    FROM unnest(p_episode_ids) AS input_ids(episode_id);

  IF distinct_episode_count <> provided_episode_count THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'episode_ids must be unique';
  END IF;

  IF existing_episode_count <> provided_episode_count THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'episode_ids must include all episodes for the work';
  END IF;

  SELECT COUNT(*)
    INTO matched_episode_count
    FROM public.episodes AS episode
    JOIN unnest(p_episode_ids) AS input_ids(episode_id)
      ON episode.id = input_ids.episode_id
   WHERE episode.work_id = p_work_id;

  IF matched_episode_count <> existing_episode_count THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'episode_ids contain ids outside the work scope';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.episodes
    WHERE work_id = p_work_id
      AND episode_number = 0
  )
    INTO has_zero_episode;

  SELECT COALESCE(MAX(episode_number), 0)
    INTO max_episode_number
    FROM public.episodes
   WHERE work_id = p_work_id;

  temporary_base := max_episode_number::BIGINT + provided_episode_count::BIGINT + 1;

  IF temporary_base + existing_episode_count::BIGINT > 2147483647 THEN
    RAISE EXCEPTION USING
      ERRCODE = '22003',
      MESSAGE = 'episode_number overflow during reorder';
  END IF;

  WITH temporary_episode_numbers AS (
    SELECT
      episode.id AS episode_id,
      (temporary_base + ROW_NUMBER() OVER (ORDER BY episode.id))::INT AS temporary_episode_number
    FROM public.episodes AS episode
    WHERE episode.work_id = p_work_id
  )
  UPDATE public.episodes AS episode
     SET episode_number = temporary_episode_numbers.temporary_episode_number
    FROM temporary_episode_numbers
   WHERE episode.id = temporary_episode_numbers.episode_id;

  WITH ordered_episode_ids AS (
    SELECT
      input_ids.episode_id,
      CASE
        WHEN has_zero_episode THEN input_ids.ordering::INT - 1
        ELSE input_ids.ordering::INT
      END AS next_episode_number
    FROM unnest(p_episode_ids) WITH ORDINALITY AS input_ids(episode_id, ordering)
  )
  UPDATE public.episodes AS episode
     SET episode_number = ordered_episode_ids.next_episode_number
    FROM ordered_episode_ids
   WHERE episode.id = ordered_episode_ids.episode_id
     AND episode.work_id = p_work_id;

  RETURN QUERY
  SELECT episode.*
    FROM public.episodes AS episode
   WHERE episode.work_id = p_work_id
   ORDER BY episode.episode_number;
END;
$$;
