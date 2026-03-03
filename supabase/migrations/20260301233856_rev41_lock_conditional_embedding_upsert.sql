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
  current_entry_updated_at TIMESTAMPTZ;
BEGIN
  SELECT entry.updated_at
  INTO current_entry_updated_at
  FROM public.codex_entries AS entry
  WHERE entry.id = input_codex_entry_id
    AND entry.work_id = input_work_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;

  IF current_entry_updated_at <> input_expected_entry_updated_at THEN
    RETURN FALSE;
  END IF;

  INSERT INTO public.codex_embeddings (
    codex_entry_id,
    work_id,
    text_chunk,
    embedding
  ) VALUES (
    input_codex_entry_id,
    input_work_id,
    input_text_chunk,
    input_embedding::vector
  )
  ON CONFLICT (codex_entry_id)
  DO UPDATE
    SET
      work_id = EXCLUDED.work_id,
      text_chunk = EXCLUDED.text_chunk,
      embedding = EXCLUDED.embedding;

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.upsert_codex_embedding_for_entry_if_fresh(UUID, UUID, TIMESTAMPTZ, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upsert_codex_embedding_for_entry_if_fresh(UUID, UUID, TIMESTAMPTZ, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.upsert_codex_embedding_for_entry_if_fresh(UUID, UUID, TIMESTAMPTZ, TEXT, TEXT) TO service_role;;
