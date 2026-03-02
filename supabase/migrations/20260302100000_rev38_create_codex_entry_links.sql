-- REV-38: Unified codex entry links table
-- Replaces per-category relation tables with a single extensible link model.

CREATE TABLE IF NOT EXISTS public.codex_entry_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
  from_entry_id UUID NOT NULL REFERENCES public.codex_entries(id) ON DELETE CASCADE,
  to_entry_id UUID NOT NULL REFERENCES public.codex_entries(id) ON DELETE CASCADE,
  link_type TEXT NOT NULL,
  description TEXT,
  start_episode INT,
  end_episode INT,
  source TEXT NOT NULL CHECK (source IN ('author', 'ai')),
  suggestion_id UUID REFERENCES public.codex_suggestions(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (from_entry_id <> to_entry_id),
  UNIQUE (work_id, from_entry_id, to_entry_id, link_type)
);

-- Indexes for common access patterns
CREATE INDEX IF NOT EXISTS idx_codex_entry_links_work_from
  ON public.codex_entry_links(work_id, from_entry_id);

CREATE INDEX IF NOT EXISTS idx_codex_entry_links_work_to
  ON public.codex_entry_links(work_id, to_entry_id);

CREATE INDEX IF NOT EXISTS idx_codex_entry_links_work_type
  ON public.codex_entry_links(work_id, link_type);

-- Auto-update updated_at
DROP TRIGGER IF EXISTS codex_entry_links_set_updated_at ON public.codex_entry_links;
CREATE TRIGGER codex_entry_links_set_updated_at
  BEFORE UPDATE ON public.codex_entry_links
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at_timestamp();

-- RLS: ownership via works.user_id
ALTER TABLE public.codex_entry_links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS codex_entry_links_access_owned_works ON public.codex_entry_links;
CREATE POLICY codex_entry_links_access_owned_works
  ON public.codex_entry_links
  FOR ALL
  USING (
    EXISTS (
      SELECT 1
      FROM public.works
      WHERE works.id = codex_entry_links.work_id
        AND works.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.works
      WHERE works.id = codex_entry_links.work_id
        AND works.user_id = auth.uid()
    )
  );

-- Backfill existing character_relations into codex_entry_links
INSERT INTO public.codex_entry_links (
  work_id, from_entry_id, to_entry_id, link_type,
  description, start_episode, end_episode, source,
  created_at, updated_at
)
SELECT
  cr.work_id,
  cr.character_a_id,
  cr.character_b_id,
  cr.relation_type,
  cr.description,
  cr.start_episode,
  cr.end_episode,
  'author',
  cr.created_at,
  cr.updated_at
FROM public.character_relations cr
ON CONFLICT (work_id, from_entry_id, to_entry_id, link_type) DO NOTHING;
