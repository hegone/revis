ALTER TABLE public.episodes
ADD COLUMN IF NOT EXISTS episode_type TEXT NOT NULL DEFAULT 'main';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'episodes_episode_type_check'
      AND conrelid = 'public.episodes'::regclass
  ) THEN
    ALTER TABLE public.episodes
    ADD CONSTRAINT episodes_episode_type_check
    CHECK (episode_type IN ('main', 'prologue'));
  END IF;
END;
$$;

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
BEGIN
  provided_episode_count := COALESCE(array_length(p_episode_ids, 1), 0);

  IF provided_episode_count = 0 THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'episode_ids must not be empty';
  END IF;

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

  UPDATE public.episodes
     SET episode_number = episode_number + 1000000
   WHERE work_id = p_work_id;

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
$$;;
