-- REV-46: Cleanup legacy relation-like attributes now modeled via codex_entry_links
--
-- These fields were previously stored as free-form JSON attributes, but the UI no longer
-- exposes them as independent attributes. They are now intended to be represented via
-- preset-based links:
-- - character.affiliation -> belongs_to
-- - character.skills -> has_skill
-- - skill.user -> has_skill (reverse)
-- - organization.leader / faction.leader -> belongs_to with role (or future preset)
-- - title.holder -> holds_title
--
-- This migration removes these legacy keys from codex_entries.attributes to prevent
-- duplication and search noise.

UPDATE public.codex_entries
SET attributes = attributes - 'affiliation' - 'skills'
WHERE category = 'character'
  AND (attributes ? 'affiliation' OR attributes ? 'skills');

UPDATE public.codex_entries
SET attributes = attributes - 'user'
WHERE category = 'skill'
  AND (attributes ? 'user');

UPDATE public.codex_entries
SET attributes = attributes - 'leader'
WHERE category = 'organization'
  AND (attributes ? 'leader');

UPDATE public.codex_entries
SET attributes = attributes - 'leader'
WHERE category = 'faction'
  AND (attributes ? 'leader');

UPDATE public.codex_entries
SET attributes = attributes - 'holder'
WHERE category = 'title'
  AND (attributes ? 'holder');

