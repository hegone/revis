CREATE OR REPLACE FUNCTION public.enforce_free_plan_codex_entry_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  owner_plan TEXT;
  current_count INTEGER;
BEGIN
  PERFORM 1
  FROM public.works
  WHERE id = NEW.work_id
  FOR UPDATE;

  SELECT users.plan
  INTO owner_plan
  FROM public.works
  JOIN public.users ON users.id = works.user_id
  WHERE works.id = NEW.work_id;

  IF owner_plan = 'free' THEN
    SELECT COUNT(*)
    INTO current_count
    FROM public.codex_entries
    WHERE work_id = NEW.work_id;

    IF current_count >= 50 THEN
      RAISE EXCEPTION USING
        ERRCODE = 'P0001',
        MESSAGE = 'FREE_PLAN_CODEX_LIMIT_EXCEEDED',
        DETAIL = format('current=%s limit=%s', current_count, 50),
        HINT = 'PLAN_LIMIT_EXCEEDED';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_free_plan_codex_entry_limit ON public.codex_entries;

CREATE TRIGGER trg_enforce_free_plan_codex_entry_limit
BEFORE INSERT ON public.codex_entries
FOR EACH ROW
EXECUTE FUNCTION public.enforce_free_plan_codex_entry_limit();;
