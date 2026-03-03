-- REV-42: Expand codex categories — add faction, race, rule, timeline, quest, title; remove custom

-- Migrate any existing "custom" entries to "event" (closest general-purpose category)
UPDATE public.codex_entries
SET category = 'event'
WHERE category = 'custom';

ALTER TABLE public.codex_entries
  DROP CONSTRAINT codex_entries_category_check,
  ADD CONSTRAINT codex_entries_category_check
    CHECK (category IN ('character','place','item','skill','organization','event','faction','race','rule','timeline','quest','title'));;
