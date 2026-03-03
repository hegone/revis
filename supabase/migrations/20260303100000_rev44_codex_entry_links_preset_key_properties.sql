-- REV-44: Align codex_entry_links with plan contract (preset_key + properties)
-- Converts REV-43 preset_id/meta/note model into:
-- - link_type (legacy fallback label)
-- - preset_key (nullable; truth for preset-based links)
-- - properties (jsonb object; preset-specific metadata)
-- - description (free-form memo)

-- 1) Add plan contract columns (idempotent)
ALTER TABLE public.codex_entry_links
  ADD COLUMN IF NOT EXISTS link_type TEXT,
  ADD COLUMN IF NOT EXISTS preset_key TEXT,
  ADD COLUMN IF NOT EXISTS properties JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS description TEXT;

-- 2) Backfill from REV-43 relationship_presets + codex_entry_links meta/note when present
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'codex_entry_links'
      AND column_name = 'preset_id'
  )
  AND EXISTS (
    SELECT 1
    FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name = 'relationship_presets'
  ) THEN
    UPDATE public.codex_entry_links cel
    SET preset_key = CASE
      WHEN rp.slug IN ('belongs_to', 'has_skill', 'participates_in', 'related') THEN rp.slug
      WHEN rp.slug = 'has_title' THEN 'holds_title'
      WHEN rp.slug IN ('located_at', 'skill_location', 'event_location') THEN 'obtained_at'
      WHEN rp.slug = 'custom' THEN 'related'
      ELSE NULL
    END
    FROM public.relationship_presets rp
    WHERE cel.preset_id = rp.id
      AND cel.preset_key IS NULL;

    UPDATE public.codex_entry_links cel
    SET link_type = COALESCE(cel.link_type, rp.label, cel.preset_key, '관련')
    FROM public.relationship_presets rp
    WHERE cel.preset_id = rp.id
      AND cel.link_type IS NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'codex_entry_links'
      AND column_name = 'meta'
  ) THEN
    UPDATE public.codex_entry_links
    SET properties = meta
    WHERE properties = '{}'::jsonb;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'codex_entry_links'
      AND column_name = 'note'
  ) THEN
    UPDATE public.codex_entry_links
    SET description = note
    WHERE description IS NULL
      AND note IS NOT NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'codex_entry_links'
      AND column_name = 'meta'
  ) THEN
    UPDATE public.codex_entry_links
    SET description = COALESCE(description, meta->>'note')
    WHERE description IS NULL;
  END IF;
END $$;

-- 3) Enforce properties object shape
ALTER TABLE public.codex_entry_links
  DROP CONSTRAINT IF EXISTS codex_entry_links_properties_is_object;

ALTER TABLE public.codex_entry_links
  ADD CONSTRAINT codex_entry_links_properties_is_object
  CHECK (jsonb_typeof(properties) = 'object');

-- 4) Ensure link_type is non-null (legacy fallback label)
UPDATE public.codex_entry_links
SET link_type = COALESCE(link_type, preset_key, '관련')
WHERE link_type IS NULL;

ALTER TABLE public.codex_entry_links
  ALTER COLUMN link_type SET NOT NULL;

-- 5) Replace unique constraint with plan-aligned partial uniqueness:
--    - preset-based links: unique by (work, from, to, preset_key)
--    - legacy links (preset_key null): unique by (work, from, to, link_type)
ALTER TABLE public.codex_entry_links
  DROP CONSTRAINT IF EXISTS codex_entry_links_work_preset_from_to_unique;

DROP INDEX IF EXISTS idx_codex_entry_links_work_preset;

CREATE UNIQUE INDEX IF NOT EXISTS codex_entry_links_work_from_to_preset_key_unique
  ON public.codex_entry_links(work_id, from_entry_id, to_entry_id, preset_key)
  WHERE preset_key IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS codex_entry_links_work_from_to_link_type_unique
  ON public.codex_entry_links(work_id, from_entry_id, to_entry_id, link_type)
  WHERE preset_key IS NULL;

CREATE INDEX IF NOT EXISTS idx_codex_entry_links_work_preset_key
  ON public.codex_entry_links(work_id, preset_key);

-- 6) Drop REV-43-only columns and table (we keep link_type as legacy fallback)
ALTER TABLE public.codex_entry_links
  DROP COLUMN IF EXISTS preset_id,
  DROP COLUMN IF EXISTS meta,
  DROP COLUMN IF EXISTS note;

DROP TABLE IF EXISTS public.relationship_presets;

