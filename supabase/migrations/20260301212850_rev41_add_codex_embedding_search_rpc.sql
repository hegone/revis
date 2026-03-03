CREATE UNIQUE INDEX IF NOT EXISTS idx_codex_embeddings_codex_entry_id
  ON public.codex_embeddings(codex_entry_id);

DROP FUNCTION IF EXISTS public.search_codex_entries_by_vector_for_work(UUID, TEXT, TEXT, TEXT, INTEGER, DOUBLE PRECISION);
CREATE OR REPLACE FUNCTION public.search_codex_entries_by_vector_for_work(
  input_work_id UUID,
  input_query_embedding TEXT,
  input_category TEXT DEFAULT NULL,
  input_status TEXT DEFAULT NULL,
  input_limit INTEGER DEFAULT 20,
  input_threshold DOUBLE PRECISION DEFAULT 0.3
)
RETURNS TABLE (
  id UUID,
  work_id UUID,
  category TEXT,
  name TEXT,
  description TEXT,
  attributes JSONB,
  speech_samples TEXT[],
  status TEXT,
  first_episode INTEGER,
  last_episode INTEGER,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  relevance_score DOUBLE PRECISION,
  match_source TEXT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    entry.id,
    entry.work_id,
    entry.category,
    entry.name,
    entry.description,
    entry.attributes,
    entry.speech_samples,
    entry.status,
    entry.first_episode,
    entry.last_episode,
    entry.created_at,
    entry.updated_at,
    GREATEST(0::DOUBLE PRECISION, 1 - (embedding_row.embedding <=> input_query_embedding::vector)) AS relevance_score,
    'semantic'::TEXT AS match_source
  FROM public.codex_embeddings AS embedding_row
  JOIN public.codex_entries AS entry
    ON entry.id = embedding_row.codex_entry_id
  WHERE embedding_row.work_id = input_work_id
    AND (input_category IS NULL OR entry.category = input_category)
    AND (input_status IS NULL OR entry.status = input_status)
    AND GREATEST(0::DOUBLE PRECISION, 1 - (embedding_row.embedding <=> input_query_embedding::vector)) >= COALESCE(input_threshold, 0.3)
  ORDER BY
    embedding_row.embedding <=> input_query_embedding::vector ASC,
    entry.id ASC
  LIMIT LEAST(GREATEST(COALESCE(input_limit, 20), 1), 200);
$$;

DROP FUNCTION IF EXISTS public.search_codex_entries_hybrid_for_work(UUID, TEXT, TEXT, TEXT, TEXT, INTEGER, DOUBLE PRECISION);
CREATE OR REPLACE FUNCTION public.search_codex_entries_hybrid_for_work(
  input_work_id UUID,
  input_query_embedding TEXT,
  input_keyword_query TEXT,
  input_category TEXT DEFAULT NULL,
  input_status TEXT DEFAULT NULL,
  input_limit INTEGER DEFAULT 20,
  input_threshold DOUBLE PRECISION DEFAULT 0.3
)
RETURNS TABLE (
  id UUID,
  work_id UUID,
  category TEXT,
  name TEXT,
  description TEXT,
  attributes JSONB,
  speech_samples TEXT[],
  status TEXT,
  first_episode INTEGER,
  last_episode INTEGER,
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ,
  relevance_score DOUBLE PRECISION,
  match_source TEXT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH normalized_query AS (
    SELECT NULLIF(BTRIM(input_keyword_query), '') AS keyword_query
  ),
  semantic_results AS (
    SELECT
      entry.id AS entry_id,
      GREATEST(0::DOUBLE PRECISION, 1 - (embedding_row.embedding <=> input_query_embedding::vector)) AS semantic_score
    FROM public.codex_embeddings AS embedding_row
    JOIN public.codex_entries AS entry
      ON entry.id = embedding_row.codex_entry_id
    WHERE embedding_row.work_id = input_work_id
      AND (input_category IS NULL OR entry.category = input_category)
      AND (input_status IS NULL OR entry.status = input_status)
      AND GREATEST(0::DOUBLE PRECISION, 1 - (embedding_row.embedding <=> input_query_embedding::vector)) >= COALESCE(input_threshold, 0.3)
  ),
  keyword_results AS (
    SELECT
      entry.id AS entry_id,
      GREATEST(
        CASE WHEN entry.name ILIKE '%' || query.keyword_query || '%' THEN 1.0 ELSE 0.0 END,
        CASE WHEN COALESCE(entry.description, '') ILIKE '%' || query.keyword_query || '%' THEN 0.85 ELSE 0.0 END,
        CASE WHEN entry.attributes::TEXT ILIKE '%' || query.keyword_query || '%' THEN 0.65 ELSE 0.0 END,
        CASE
          WHEN EXISTS (
            SELECT 1
            FROM UNNEST(entry.speech_samples) AS sample
            WHERE sample ILIKE '%' || query.keyword_query || '%'
          )
          THEN 0.65
          ELSE 0.0
        END
      )::DOUBLE PRECISION AS keyword_score
    FROM public.codex_entries AS entry
    CROSS JOIN normalized_query AS query
    WHERE query.keyword_query IS NOT NULL
      AND entry.work_id = input_work_id
      AND (input_category IS NULL OR entry.category = input_category)
      AND (input_status IS NULL OR entry.status = input_status)
      AND (
        entry.name ILIKE '%' || query.keyword_query || '%'
        OR COALESCE(entry.description, '') ILIKE '%' || query.keyword_query || '%'
        OR entry.attributes::TEXT ILIKE '%' || query.keyword_query || '%'
        OR EXISTS (
          SELECT 1
          FROM UNNEST(entry.speech_samples) AS sample
          WHERE sample ILIKE '%' || query.keyword_query || '%'
        )
      )
  ),
  combined AS (
    SELECT
      COALESCE(semantic_results.entry_id, keyword_results.entry_id) AS entry_id,
      COALESCE(semantic_results.semantic_score, 0.0) AS semantic_score,
      COALESCE(keyword_results.keyword_score, 0.0) AS keyword_score
    FROM semantic_results
    FULL OUTER JOIN keyword_results
      ON keyword_results.entry_id = semantic_results.entry_id
  )
  SELECT
    entry.id,
    entry.work_id,
    entry.category,
    entry.name,
    entry.description,
    entry.attributes,
    entry.speech_samples,
    entry.status,
    entry.first_episode,
    entry.last_episode,
    entry.created_at,
    entry.updated_at,
    LEAST(1.0, GREATEST(0.0, (combined.semantic_score * 0.7) + (combined.keyword_score * 0.3)))::DOUBLE PRECISION AS relevance_score,
    CASE
      WHEN combined.semantic_score > 0.0 AND combined.keyword_score > 0.0 THEN 'both'
      WHEN combined.semantic_score > 0.0 THEN 'semantic'
      ELSE 'keyword'
    END AS match_source
  FROM combined
  JOIN public.codex_entries AS entry
    ON entry.id = combined.entry_id
  WHERE combined.semantic_score > 0.0 OR combined.keyword_score > 0.0
  ORDER BY
    relevance_score DESC,
    combined.semantic_score DESC,
    combined.keyword_score DESC,
    entry.id ASC
  LIMIT LEAST(GREATEST(COALESCE(input_limit, 20), 1), 200);
$$;

REVOKE ALL ON FUNCTION public.search_codex_entries_by_vector_for_work(UUID, TEXT, TEXT, TEXT, INTEGER, DOUBLE PRECISION) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_codex_entries_by_vector_for_work(UUID, TEXT, TEXT, TEXT, INTEGER, DOUBLE PRECISION) TO authenticated;
GRANT EXECUTE ON FUNCTION public.search_codex_entries_by_vector_for_work(UUID, TEXT, TEXT, TEXT, INTEGER, DOUBLE PRECISION) TO service_role;

REVOKE ALL ON FUNCTION public.search_codex_entries_hybrid_for_work(UUID, TEXT, TEXT, TEXT, TEXT, INTEGER, DOUBLE PRECISION) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_codex_entries_hybrid_for_work(UUID, TEXT, TEXT, TEXT, TEXT, INTEGER, DOUBLE PRECISION) TO authenticated;
GRANT EXECUTE ON FUNCTION public.search_codex_entries_hybrid_for_work(UUID, TEXT, TEXT, TEXT, TEXT, INTEGER, DOUBLE PRECISION) TO service_role;;
