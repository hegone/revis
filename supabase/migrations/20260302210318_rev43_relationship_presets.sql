-- REV-43: Structured relationship presets
-- Creates relationship_presets table and migrates codex_entry_links
-- from free-text link_type to preset_id FK.

-- 1. Create the relationship_presets table
CREATE TABLE IF NOT EXISTS public.relationship_presets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE NOT NULL,
  source_category TEXT NOT NULL,
  target_category TEXT NOT NULL,
  label TEXT NOT NULL,
  reverse_label TEXT NOT NULL,
  meta_schema JSONB NOT NULL DEFAULT '[]',
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT valid_source_category CHECK (
    source_category IN ('character','place','item','skill','organization',
    'event','faction','race','rule','timeline','quest','title','*')
  ),
  CONSTRAINT valid_target_category CHECK (
    target_category IN ('character','place','item','skill','organization',
    'event','faction','race','rule','timeline','quest','title','*')
  )
);

-- 2. Seed core presets
INSERT INTO public.relationship_presets (slug, source_category, target_category, label, reverse_label, meta_schema, sort_order) VALUES
  ('belongs_to',        'character', 'organization', '소속',           '구성원',           '[{"key":"position","label":"직책","type":"text"},{"key":"joinedEpisode","label":"합류 시점","type":"number"}]', 1),
  ('hostile_to_org',    'character', 'organization', '적대',           '적대 인물',        '[{"key":"reason","label":"이유","type":"text"}]', 2),
  ('allied_with_org',   'character', 'organization', '동맹',           '동맹 인물',        '[]', 3),
  ('has_skill',         'character', 'skill',        '보유 스킬',      '사용자',           '[{"key":"proficiency","label":"숙련도","type":"select","options":["하","중","상","최상"]},{"key":"acquiredEpisode","label":"습득 시점","type":"number"}]', 4),
  ('taught_skill',      'character', 'skill',        '전수',           '전수자',           '[{"key":"taughtEpisode","label":"전수 시점","type":"number"}]', 5),
  ('has_item',          'character', 'item',         '장착/보유 아이템','소유자',           '[{"key":"acquiredEpisode","label":"획득 시점","type":"number"}]', 6),
  ('has_title',         'character', 'title',        '보유 칭호',      '보유자',           '[{"key":"grantedEpisode","label":"수여 시점","type":"number"}]', 7),
  ('participates_in',   'character', 'event',        '참여 이벤트',    '참여자',           '[{"key":"role","label":"역할","type":"text"}]', 8),
  ('caused_event',      'character', 'event',        '유발',           '유발자',           '[]', 9),
  ('witnessed_event',   'character', 'event',        '목격',           '목격자',           '[]', 10),
  ('member_of_faction', 'character', 'faction',      '소속 세력',      '구성원',           '[{"key":"rank","label":"직위","type":"text"}]', 11),
  ('is_race',           'character', 'race',         '종족',           '구성원',           '[]', 12),
  ('rival',             'character', 'character',    '라이벌',         '라이벌',           '[]', 13),
  ('ally',              'character', 'character',    '동맹',           '동맹',             '[]', 14),
  ('mentor',            'character', 'character',    '스승',           '제자',             '[]', 15),
  ('family',            'character', 'character',    '가족',           '가족',             '[{"key":"relation","label":"관계","type":"select","options":["부모","자녀","형제","배우자"]}]', 16),
  ('located_at',        'item',      'place',        '획득 위치',      '획득 가능 아이템', '[]', 17),
  ('skill_location',    'skill',     'place',        '습득 장소',      '습득 가능 스킬',   '[]', 18),
  ('event_location',    'event',     'place',        '발생 장소',      '발생 이벤트',      '[]', 19),
  ('custom',            '*',         '*',            '관련',           '관련',             '[]', 99);

-- 3. Add preset_id column to codex_entry_links
ALTER TABLE public.codex_entry_links
  ADD COLUMN preset_id UUID REFERENCES public.relationship_presets(id);

-- 4. Add meta column (replaces description for structured data)
ALTER TABLE public.codex_entry_links
  ADD COLUMN meta JSONB NOT NULL DEFAULT '{}';

-- 5. Add note column (free-form memo)
ALTER TABLE public.codex_entry_links
  ADD COLUMN note TEXT;

-- 6. Backfill: map existing link_type to custom preset
UPDATE public.codex_entry_links
SET preset_id = (SELECT id FROM public.relationship_presets WHERE slug = 'custom'),
    meta = CASE
      WHEN description IS NOT NULL THEN jsonb_build_object('note', description)
      ELSE '{}'::jsonb
    END
WHERE preset_id IS NULL;

-- 7. Make preset_id NOT NULL after backfill
ALTER TABLE public.codex_entry_links
  ALTER COLUMN preset_id SET NOT NULL;

-- 8. Drop old columns
ALTER TABLE public.codex_entry_links
  DROP COLUMN link_type,
  DROP COLUMN description;

-- 9. Update unique constraint (replace link_type with preset_id)
ALTER TABLE public.codex_entry_links
  DROP CONSTRAINT IF EXISTS codex_entry_links_work_id_from_entry_id_to_entry_id_link_ty_key;

ALTER TABLE public.codex_entry_links
  ADD CONSTRAINT codex_entry_links_work_preset_from_to_unique
  UNIQUE (work_id, from_entry_id, to_entry_id, preset_id);

-- 10. Replace link_type index with preset_id index
DROP INDEX IF EXISTS idx_codex_entry_links_work_type;
CREATE INDEX idx_codex_entry_links_work_preset
  ON public.codex_entry_links(work_id, preset_id);

-- 11. RLS for relationship_presets (read-only for all authenticated users)
ALTER TABLE public.relationship_presets ENABLE ROW LEVEL SECURITY;

CREATE POLICY relationship_presets_read_all
  ON public.relationship_presets
  FOR SELECT
  TO authenticated
  USING (true);;
