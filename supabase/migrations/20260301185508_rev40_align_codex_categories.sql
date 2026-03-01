-- REV-40: Align codex category enum with product spec (faction -> organization)

ALTER TABLE public.codex_entries
  DROP CONSTRAINT codex_entries_category_check,
  ADD CONSTRAINT codex_entries_category_check
    CHECK (category IN ('character','place','item','skill','organization','event','custom'));
