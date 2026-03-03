DROP FUNCTION IF EXISTS public.search_codex_entries_for_work(UUID, TEXT, TEXT, TEXT, TEXT, BOOLEAN);
DROP FUNCTION IF EXISTS public.search_codex_entries_for_work(UUID, TEXT, TEXT, TEXT, TEXT, BOOLEAN, INTEGER);

CREATE OR REPLACE FUNCTION public.search_codex_entries_for_work(
  input_work_id UUID,
  input_query TEXT,
  input_category TEXT DEFAULT NULL,
  input_status TEXT DEFAULT NULL,
  input_sort_key TEXT DEFAULT 'name',
  input_sort_ascending BOOLEAN DEFAULT TRUE,
  input_limit INTEGER DEFAULT 100
)
RETURNS SETOF public.codex_entries
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT entry.*
  FROM public.codex_entries AS entry
  WHERE entry.work_id = input_work_id
    AND (input_category IS NULL OR entry.category = input_category)
    AND (input_status IS NULL OR entry.status = input_status)
    AND (
      entry.name ILIKE '%' || input_query || '%'
      OR COALESCE(entry.description, '') ILIKE '%' || input_query || '%'
      OR entry.attributes::text ILIKE '%' || input_query || '%'
    )
  ORDER BY
    CASE WHEN input_sort_key = 'name' AND input_sort_ascending THEN entry.name END ASC,
    CASE WHEN input_sort_key = 'name' AND NOT input_sort_ascending THEN entry.name END DESC,
    CASE WHEN input_sort_key = 'created_at' AND input_sort_ascending THEN entry.created_at END ASC,
    CASE WHEN input_sort_key = 'created_at' AND NOT input_sort_ascending THEN entry.created_at END DESC,
    CASE WHEN input_sort_key = 'updated_at' AND input_sort_ascending THEN entry.updated_at END ASC,
    CASE WHEN input_sort_key = 'updated_at' AND NOT input_sort_ascending THEN entry.updated_at END DESC,
    CASE WHEN input_sort_key = 'first_episode' AND input_sort_ascending THEN entry.first_episode END ASC NULLS LAST,
    CASE WHEN input_sort_key = 'first_episode' AND NOT input_sort_ascending THEN entry.first_episode END DESC NULLS LAST,
    entry.id ASC
  LIMIT LEAST(GREATEST(COALESCE(input_limit, 100), 1), 200);
$$;

REVOKE ALL ON FUNCTION public.search_codex_entries_for_work(UUID, TEXT, TEXT, TEXT, TEXT, BOOLEAN, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_codex_entries_for_work(UUID, TEXT, TEXT, TEXT, TEXT, BOOLEAN, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.search_codex_entries_for_work(UUID, TEXT, TEXT, TEXT, TEXT, BOOLEAN, INTEGER) TO service_role;;
