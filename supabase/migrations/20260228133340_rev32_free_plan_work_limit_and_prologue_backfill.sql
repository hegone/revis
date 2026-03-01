CREATE OR REPLACE FUNCTION public.enforce_free_plan_work_limit()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  owner_plan TEXT;
  non_archived_work_count INT;
BEGIN
  IF NEW.status = 'archived' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE'
     AND NEW.user_id = OLD.user_id
     AND OLD.status <> 'archived'
     AND NEW.status <> 'archived' THEN
    RETURN NEW;
  END IF;

  SELECT plan
    INTO owner_plan
    FROM public.users
   WHERE id = NEW.user_id
   FOR UPDATE;

  IF owner_plan = 'free' THEN
    SELECT COUNT(*)
      INTO non_archived_work_count
      FROM public.works
     WHERE user_id = NEW.user_id
       AND status <> 'archived'
       AND (NEW.id IS NULL OR id <> NEW.id);

    IF non_archived_work_count >= 1 THEN
      RAISE EXCEPTION USING
        ERRCODE = 'P0001',
        MESSAGE = 'free_plan_work_limit_exceeded',
        DETAIL = 'free users can own only one non-archived work';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS works_enforce_free_plan_limit ON public.works;
CREATE TRIGGER works_enforce_free_plan_limit
  BEFORE INSERT OR UPDATE OF user_id, status ON public.works
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_free_plan_work_limit();

UPDATE public.episodes
   SET episode_type = 'prologue'
 WHERE episode_number = 0
   AND episode_type <> 'prologue';;
