-- REV-45: Remove legacy relation storage
-- - Enforce preset-based codex_entry_links (preset_key NOT NULL)
-- - Drop legacy link_type column and uniqueness/indexes
-- - Drop legacy character_relations table

-- Drop indexes that may conflict with preset_key backfill/dedup.
DROP INDEX IF EXISTS idx_codex_entry_links_work_type;
DROP INDEX IF EXISTS codex_entry_links_work_from_to_link_type_unique;
DROP INDEX IF EXISTS codex_entry_links_work_from_to_preset_key_unique;
DROP INDEX IF EXISTS idx_codex_entry_links_work_preset_key;
DROP INDEX IF EXISTS idx_codex_entry_links_work_preset;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'codex_entry_links'
      AND column_name = 'preset_key'
  ) THEN
    -- Backfill preset_key for any legacy rows before enforcing NOT NULL.
    IF EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'codex_entry_links'
        AND column_name = 'link_type'
    ) THEN
      UPDATE public.codex_entry_links
      SET preset_key = CASE
        WHEN link_type IN ('belongs_to', '소속') THEN 'belongs_to'
        WHEN link_type IN ('has_skill', '보유 스킬') THEN 'has_skill'
        WHEN link_type IN ('participates_in', '참여') THEN 'participates_in'
        WHEN link_type IN ('holds_title', '칭호 보유') THEN 'holds_title'
        WHEN link_type IN ('obtained_at', '획득 위치') THEN 'obtained_at'
        WHEN link_type IN ('related', '관련') THEN 'related'
        ELSE 'related'
      END
      WHERE preset_key IS NULL;
    ELSE
      UPDATE public.codex_entry_links
      SET preset_key = 'related'
      WHERE preset_key IS NULL;
    END IF;

    -- Deduplicate potential collisions created by collapsing multiple legacy types into one preset_key.
    DELETE FROM public.codex_entry_links cel
    USING (
      SELECT id
      FROM (
        SELECT
          id,
          row_number() OVER (
            PARTITION BY work_id, from_entry_id, to_entry_id, preset_key
            ORDER BY updated_at DESC, created_at DESC, id DESC
          ) AS rn
        FROM public.codex_entry_links
        WHERE preset_key IS NOT NULL
      ) ranked
      WHERE ranked.rn > 1
    ) duplicates
    WHERE cel.id = duplicates.id;

    -- Enforce allowed preset keys (no user-defined presets in this phase).
    ALTER TABLE public.codex_entry_links
      DROP CONSTRAINT IF EXISTS codex_entry_links_preset_key_allowed;

    ALTER TABLE public.codex_entry_links
      ADD CONSTRAINT codex_entry_links_preset_key_allowed
      CHECK (
        preset_key IN (
          'belongs_to',
          'has_skill',
          'participates_in',
          'holds_title',
          'obtained_at',
          'related'
        )
      );

    ALTER TABLE public.codex_entry_links
      ALTER COLUMN preset_key SET DEFAULT 'related',
      ALTER COLUMN preset_key SET NOT NULL;
  END IF;
END $$;

-- Drop any unique constraints that still reference link_type.
DO $$
DECLARE
  constraint_name TEXT;
BEGIN
  FOR constraint_name IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'codex_entry_links'
      AND c.contype = 'u'
      AND pg_get_constraintdef(c.oid) LIKE '%link_type%'
  LOOP
    EXECUTE format('ALTER TABLE public.codex_entry_links DROP CONSTRAINT IF EXISTS %I', constraint_name);
  END LOOP;
END $$;

-- Replace legacy indexes with preset-based uniqueness.
DROP INDEX IF EXISTS idx_codex_entry_links_work_type;
DROP INDEX IF EXISTS codex_entry_links_work_from_to_link_type_unique;
DROP INDEX IF EXISTS codex_entry_links_work_from_to_preset_key_unique;
DROP INDEX IF EXISTS idx_codex_entry_links_work_preset_key;
DROP INDEX IF EXISTS idx_codex_entry_links_work_preset;

CREATE UNIQUE INDEX IF NOT EXISTS codex_entry_links_work_from_to_preset_key_unique
  ON public.codex_entry_links(work_id, from_entry_id, to_entry_id, preset_key);

CREATE INDEX IF NOT EXISTS idx_codex_entry_links_work_preset_key
  ON public.codex_entry_links(work_id, preset_key);

-- Drop legacy label column (labels are derived from preset registry).
ALTER TABLE public.codex_entry_links
  DROP COLUMN IF EXISTS link_type;

-- Drop legacy character_relations table and its data.
DROP TABLE IF EXISTS public.character_relations;
