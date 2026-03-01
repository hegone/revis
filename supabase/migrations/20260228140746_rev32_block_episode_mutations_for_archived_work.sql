CREATE OR REPLACE FUNCTION public.prevent_episode_mutation_on_archived_work()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  target_work_id UUID;
  target_work_status TEXT;
BEGIN
  target_work_id := CASE
    WHEN TG_OP = 'DELETE' THEN OLD.work_id
    ELSE NEW.work_id
  END;

  SELECT status
    INTO target_work_status
    FROM public.works
   WHERE id = target_work_id
   FOR SHARE;

  IF target_work_status = 'archived' THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0001',
      MESSAGE = 'work_archived';
  END IF;

  RETURN CASE
    WHEN TG_OP = 'DELETE' THEN OLD
    ELSE NEW
  END;
END;
$$;

DROP TRIGGER IF EXISTS episodes_block_archived_work_mutation ON public.episodes;
CREATE TRIGGER episodes_block_archived_work_mutation
  BEFORE INSERT OR UPDATE OR DELETE ON public.episodes
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_episode_mutation_on_archived_work();;
