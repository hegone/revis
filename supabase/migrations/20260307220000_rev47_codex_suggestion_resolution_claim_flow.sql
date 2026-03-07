ALTER TABLE public.codex_suggestions
  DROP CONSTRAINT IF EXISTS codex_suggestions_status_check;

ALTER TABLE public.codex_suggestions
  ADD CONSTRAINT codex_suggestions_status_check
  CHECK (status IN ('pending', 'resolving', 'approved', 'rejected', 'modified'));

CREATE OR REPLACE FUNCTION public.claim_codex_suggestion_resolution(
  p_work_id UUID,
  p_suggestion_id UUID
)
RETURNS public.codex_suggestions
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  claimed_suggestion public.codex_suggestions%ROWTYPE;
BEGIN
  UPDATE public.codex_suggestions
     SET status = 'resolving'
   WHERE id = p_suggestion_id
     AND work_id = p_work_id
     AND status = 'pending'
  RETURNING *
       INTO claimed_suggestion;

  RETURN claimed_suggestion;
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_codex_suggestion_resolution(
  p_work_id UUID,
  p_suggestion_id UUID,
  p_resolution TEXT,
  p_target_entry_id UUID DEFAULT NULL
)
RETURNS public.codex_suggestions
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  completed_suggestion public.codex_suggestions%ROWTYPE;
BEGIN
  IF p_resolution NOT IN ('approved', 'rejected', 'modified') THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'codex_suggestion_resolution_invalid_status';
  END IF;

  UPDATE public.codex_suggestions
     SET status = p_resolution,
         resolved_at = now(),
         target_entry_id = COALESCE(p_target_entry_id, target_entry_id)
   WHERE id = p_suggestion_id
     AND work_id = p_work_id
     AND status = 'resolving'
  RETURNING *
       INTO completed_suggestion;

  RETURN completed_suggestion;
END;
$$;

CREATE OR REPLACE FUNCTION public.release_codex_suggestion_resolution(
  p_work_id UUID,
  p_suggestion_id UUID
)
RETURNS public.codex_suggestions
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  released_suggestion public.codex_suggestions%ROWTYPE;
BEGIN
  UPDATE public.codex_suggestions
     SET status = 'pending',
         resolved_at = NULL
   WHERE id = p_suggestion_id
     AND work_id = p_work_id
     AND status = 'resolving'
  RETURNING *
       INTO released_suggestion;

  RETURN released_suggestion;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.claim_codex_suggestion_resolution(UUID, UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.complete_codex_suggestion_resolution(UUID, UUID, TEXT, UUID) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.release_codex_suggestion_resolution(UUID, UUID) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.claim_codex_suggestion_resolution(UUID, UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.complete_codex_suggestion_resolution(UUID, UUID, TEXT, UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.release_codex_suggestion_resolution(UUID, UUID) TO authenticated, service_role;
