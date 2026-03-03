CREATE OR REPLACE FUNCTION public.upsert_codex_embedding_for_entry_if_fresh(
  input_work_id UUID,
  input_codex_entry_id UUID,
  input_expected_entry_updated_at TIMESTAMPTZ,
  input_text_chunk TEXT,
  input_embedding TEXT
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  affected_rows INTEGER;
BEGIN
  INSERT INTO public.codex_embeddings (
    codex_entry_id,
    work_id,
    text_chunk,
    embedding
  )
  SELECT
    input_codex_entry_id,
    input_work_id,
    input_text_chunk,
    input_embedding::vector
  FROM public.codex_entries AS entry
  WHERE entry.id = input_codex_entry_id
    AND entry.work_id = input_work_id
    AND entry.updated_at = input_expected_entry_updated_at
  ON CONFLICT (codex_entry_id)
  DO UPDATE
    SET
      text_chunk = EXCLUDED.text_chunk,
      embedding = EXCLUDED.embedding
  WHERE EXISTS (
    SELECT 1
    FROM public.codex_entries AS entry
    WHERE entry.id = EXCLUDED.codex_entry_id
      AND entry.work_id = input_work_id
      AND entry.updated_at = input_expected_entry_updated_at
  );

  GET DIAGNOSTICS affected_rows = ROW_COUNT;
  RETURN affected_rows > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_codex_embedding_for_entry_if_fresh(UUID, UUID, TIMESTAMPTZ, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_codex_embedding_for_entry_if_fresh(UUID, UUID, TIMESTAMPTZ, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_codex_embedding_for_entry_if_fresh(UUID, UUID, TIMESTAMPTZ, TEXT, TEXT) TO service_role;;
