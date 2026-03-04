CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;

CREATE INDEX IF NOT EXISTS idx_codex_entries_work_status
  ON public.codex_entries(work_id, status);

CREATE INDEX IF NOT EXISTS idx_codex_entries_search_text_trgm
  ON public.codex_entries
  USING gin (
    (
      COALESCE(name, '')
      || ' ' || COALESCE(description, '')
      || ' ' || COALESCE(attributes::text, '')
      || ' ' || COALESCE(array_to_string(speech_samples, ' '), '')
    ) gin_trgm_ops
  );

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
  WITH escaped_query AS (
    SELECT
      REPLACE(
        REPLACE(
          REPLACE(input_query, E'\\', E'\\\\'),
          '%',
          E'\\%'
        ),
        '_',
        E'\\_'
      ) AS escaped_keyword_query
  ),
  pattern AS (
    SELECT '%' || escaped_keyword_query || '%' AS keyword_pattern
    FROM escaped_query
  )
  SELECT entry.*
  FROM public.codex_entries AS entry
  JOIN pattern
    ON TRUE
  WHERE entry.work_id = input_work_id
    AND (input_category IS NULL OR entry.category = input_category)
    AND (input_status IS NULL OR entry.status = input_status)
    AND (
      COALESCE(entry.name, '')
      || ' ' || COALESCE(entry.description, '')
      || ' ' || COALESCE(entry.attributes::text, '')
      || ' ' || COALESCE(array_to_string(entry.speech_samples, ' '), '')
    ) ILIKE pattern.keyword_pattern ESCAPE E'\\'
    AND (
      entry.name ILIKE pattern.keyword_pattern ESCAPE E'\\'
      OR COALESCE(entry.description, '') ILIKE pattern.keyword_pattern ESCAPE E'\\'
      OR entry.attributes::text ILIKE pattern.keyword_pattern ESCAPE E'\\'
      OR EXISTS (
        SELECT 1
        FROM UNNEST(entry.speech_samples) AS sample
        WHERE sample ILIKE pattern.keyword_pattern ESCAPE E'\\'
      )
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
  escaped_query AS (
    SELECT
      REPLACE(
        REPLACE(
          REPLACE(query.keyword_query, E'\\', E'\\\\'),
          '%',
          E'\\%'
        ),
        '_',
        E'\\_'
      ) AS escaped_keyword_query
    FROM normalized_query AS query
    WHERE query.keyword_query IS NOT NULL
  ),
  semantic_scored AS (
    SELECT
      entry.id AS entry_id,
      GREATEST(0::DOUBLE PRECISION, 1 - (embedding_row.embedding <=> input_query_embedding::vector)) AS semantic_score
    FROM public.codex_embeddings AS embedding_row
    JOIN public.codex_entries AS entry
      ON entry.id = embedding_row.codex_entry_id
    WHERE embedding_row.work_id = input_work_id
      AND (input_category IS NULL OR entry.category = input_category)
      AND (input_status IS NULL OR entry.status = input_status)
  ),
  semantic_results AS (
    SELECT
      semantic_scored.entry_id,
      semantic_scored.semantic_score
    FROM semantic_scored
    WHERE semantic_scored.semantic_score >= COALESCE(input_threshold, 0.3)
  ),
  keyword_results AS (
    SELECT
      entry.id AS entry_id,
      GREATEST(
        CASE WHEN keyword_match.name_matches THEN 1.0 ELSE 0.0 END,
        CASE WHEN keyword_match.description_matches THEN 0.85 ELSE 0.0 END,
        CASE WHEN keyword_match.attributes_matches THEN 0.65 ELSE 0.0 END,
        CASE WHEN keyword_match.speech_matches THEN 0.65 ELSE 0.0 END
      )::DOUBLE PRECISION AS keyword_score
    FROM public.codex_entries AS entry
    JOIN escaped_query AS query
      ON TRUE
    CROSS JOIN LATERAL (
      SELECT '%' || query.escaped_keyword_query || '%' AS keyword_pattern
    ) AS pattern
    CROSS JOIN LATERAL (
      SELECT
        entry.name ILIKE pattern.keyword_pattern ESCAPE E'\\' AS name_matches,
        COALESCE(entry.description, '') ILIKE pattern.keyword_pattern ESCAPE E'\\' AS description_matches,
        entry.attributes::text ILIKE pattern.keyword_pattern ESCAPE E'\\' AS attributes_matches,
        EXISTS (
          SELECT 1
          FROM UNNEST(entry.speech_samples) AS sample
          WHERE sample ILIKE pattern.keyword_pattern ESCAPE E'\\'
        ) AS speech_matches
    ) AS keyword_match
    WHERE entry.work_id = input_work_id
      AND (input_category IS NULL OR entry.category = input_category)
      AND (input_status IS NULL OR entry.status = input_status)
      AND (
        COALESCE(entry.name, '')
        || ' ' || COALESCE(entry.description, '')
        || ' ' || COALESCE(entry.attributes::text, '')
        || ' ' || COALESCE(array_to_string(entry.speech_samples, ' '), '')
      ) ILIKE pattern.keyword_pattern ESCAPE E'\\'
      AND (
        keyword_match.name_matches
        OR keyword_match.description_matches
        OR keyword_match.attributes_matches
        OR keyword_match.speech_matches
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

REVOKE ALL ON FUNCTION public.search_codex_entries_for_work(UUID, TEXT, TEXT, TEXT, TEXT, BOOLEAN, INTEGER) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_codex_entries_for_work(UUID, TEXT, TEXT, TEXT, TEXT, BOOLEAN, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.search_codex_entries_for_work(UUID, TEXT, TEXT, TEXT, TEXT, BOOLEAN, INTEGER) TO service_role;

REVOKE ALL ON FUNCTION public.search_codex_entries_hybrid_for_work(UUID, TEXT, TEXT, TEXT, TEXT, INTEGER, DOUBLE PRECISION) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_codex_entries_hybrid_for_work(UUID, TEXT, TEXT, TEXT, TEXT, INTEGER, DOUBLE PRECISION) TO authenticated;
GRANT EXECUTE ON FUNCTION public.search_codex_entries_hybrid_for_work(UUID, TEXT, TEXT, TEXT, TEXT, INTEGER, DOUBLE PRECISION) TO service_role;
