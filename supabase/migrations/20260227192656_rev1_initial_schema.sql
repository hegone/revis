CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "vector";

CREATE OR REPLACE FUNCTION public.set_updated_at_timestamp()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  avatar_url TEXT,
  plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'pro', 'master')),
  plan_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.works (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  genre TEXT,
  platform TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'hiatus', 'archived')),
  settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_works_user_id ON public.works(user_id);

CREATE TABLE IF NOT EXISTS public.episodes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
  episode_number INT NOT NULL,
  title TEXT,
  content_json JSONB,
  content_text TEXT,
  char_count INT NOT NULL DEFAULT 0,
  char_count_with_spaces INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'reviewing', 'proofread', 'ready', 'published')),
  writing_time_seconds INT NOT NULL DEFAULT 0,
  version INT NOT NULL DEFAULT 1,
  last_snapshot_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (work_id, episode_number)
);

CREATE INDEX IF NOT EXISTS idx_episodes_work_id ON public.episodes(work_id);
CREATE INDEX IF NOT EXISTS idx_episodes_work_status ON public.episodes(work_id, status);

CREATE TABLE IF NOT EXISTS public.episode_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  episode_id UUID NOT NULL REFERENCES public.episodes(id) ON DELETE CASCADE,
  version_no INT NOT NULL,
  content_json JSONB NOT NULL,
  content_text TEXT NOT NULL,
  char_count INT NOT NULL DEFAULT 0,
  trigger TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (episode_id, version_no)
);

CREATE INDEX IF NOT EXISTS idx_episode_versions_episode_id ON public.episode_versions(episode_id);

CREATE TABLE IF NOT EXISTS public.codex_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('character', 'place', 'item', 'skill', 'faction', 'event', 'custom')),
  name TEXT NOT NULL,
  description TEXT,
  attributes JSONB NOT NULL DEFAULT '{}'::jsonb,
  speech_samples TEXT[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'draft')),
  first_episode INT,
  last_episode INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_codex_work_category ON public.codex_entries(work_id, category);
CREATE INDEX IF NOT EXISTS idx_codex_work_name ON public.codex_entries(work_id, name);

CREATE TABLE IF NOT EXISTS public.character_relations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
  character_a_id UUID NOT NULL REFERENCES public.codex_entries(id) ON DELETE CASCADE,
  character_b_id UUID NOT NULL REFERENCES public.codex_entries(id) ON DELETE CASCADE,
  relation_type TEXT NOT NULL,
  description TEXT,
  start_episode INT,
  end_episode INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (character_a_id <> character_b_id)
);

CREATE INDEX IF NOT EXISTS idx_character_relations_work_id ON public.character_relations(work_id);

CREATE TABLE IF NOT EXISTS public.codex_changelog (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  codex_entry_id UUID NOT NULL REFERENCES public.codex_entries(id) ON DELETE CASCADE,
  episode_id UUID REFERENCES public.episodes(id) ON DELETE SET NULL,
  change_type TEXT NOT NULL CHECK (change_type IN ('created', 'updated', 'archived')),
  field_name TEXT,
  old_value JSONB,
  new_value JSONB,
  confirmed_by_author BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_codex_changelog_entry_created_at
  ON public.codex_changelog(codex_entry_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.codex_embeddings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  codex_entry_id UUID NOT NULL REFERENCES public.codex_entries(id) ON DELETE CASCADE,
  work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
  text_chunk TEXT NOT NULL,
  embedding VECTOR(1536) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_codex_embeddings_work_id ON public.codex_embeddings(work_id);
CREATE INDEX IF NOT EXISTS idx_codex_embeddings_vector
  ON public.codex_embeddings
  USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);

CREATE TABLE IF NOT EXISTS public.analysis_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  episode_id UUID REFERENCES public.episodes(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (type IN ('extract_settings', 'full_contradiction_scan', 'proofread', 'inline_check', 'batch_import_parse', 'foreshadow_check')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed', 'cancelled')),
  input_params JSONB,
  input_hash TEXT,
  result JSONB,
  model TEXT,
  token_usage JSONB,
  error JSONB,
  retry_count INT NOT NULL DEFAULT 0,
  max_retries INT NOT NULL DEFAULT 2,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  started_at TIMESTAMPTZ,
  finished_at TIMESTAMPTZ,
  estimated_cost_krw NUMERIC(10, 2)
);

CREATE INDEX IF NOT EXISTS idx_jobs_status
  ON public.analysis_jobs(status)
  WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_jobs_work ON public.analysis_jobs(work_id, type);

CREATE TABLE IF NOT EXISTS public.codex_suggestions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
  job_id UUID REFERENCES public.analysis_jobs(id) ON DELETE SET NULL,
  episode_id UUID REFERENCES public.episodes(id) ON DELETE SET NULL,
  suggestion_type TEXT NOT NULL CHECK (suggestion_type IN ('new_entry', 'update_entry', 'new_relation')),
  category TEXT,
  target_entry_id UUID REFERENCES public.codex_entries(id) ON DELETE SET NULL,
  suggested_data JSONB NOT NULL,
  reasoning TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'modified')),
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_codex_suggestions_work_status
  ON public.codex_suggestions(work_id, status);

CREATE TABLE IF NOT EXISTS public.contradictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  work_id UUID NOT NULL REFERENCES public.works(id) ON DELETE CASCADE,
  job_id UUID REFERENCES public.analysis_jobs(id) ON DELETE SET NULL,
  type TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('high', 'medium', 'low')),
  description TEXT NOT NULL,
  episode_a_id UUID REFERENCES public.episodes(id) ON DELETE SET NULL,
  episode_a_number INT,
  episode_b_id UUID REFERENCES public.episodes(id) ON DELETE SET NULL,
  episode_b_number INT,
  location_in_text JSONB,
  related_codex_ids UUID[] NOT NULL DEFAULT '{}',
  evidence JSONB,
  status TEXT NOT NULL DEFAULT 'candidate' CHECK (status IN ('candidate', 'confirmed', 'resolved', 'dismissed')),
  resolved_at TIMESTAMPTZ,
  resolution_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_contradictions_work_status
  ON public.contradictions(work_id, status);

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  work_id UUID REFERENCES public.works(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON public.notifications(user_id, created_at DESC)
  WHERE read_at IS NULL;

CREATE TABLE IF NOT EXISTS public.usage_counters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  ym TEXT NOT NULL,
  key TEXT NOT NULL CHECK (key IN ('analysis_runs', 'works_count', 'codex_entries', 'export_count')),
  value INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, ym, key)
);

CREATE INDEX IF NOT EXISTS idx_usage_counters_user_ym ON public.usage_counters(user_id, ym);

DROP TRIGGER IF EXISTS users_set_updated_at ON public.users;
CREATE TRIGGER users_set_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at_timestamp();

DROP TRIGGER IF EXISTS works_set_updated_at ON public.works;
CREATE TRIGGER works_set_updated_at
  BEFORE UPDATE ON public.works
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at_timestamp();

DROP TRIGGER IF EXISTS episodes_set_updated_at ON public.episodes;
CREATE TRIGGER episodes_set_updated_at
  BEFORE UPDATE ON public.episodes
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at_timestamp();

DROP TRIGGER IF EXISTS codex_entries_set_updated_at ON public.codex_entries;
CREATE TRIGGER codex_entries_set_updated_at
  BEFORE UPDATE ON public.codex_entries
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at_timestamp();

DROP TRIGGER IF EXISTS character_relations_set_updated_at ON public.character_relations;
CREATE TRIGGER character_relations_set_updated_at
  BEFORE UPDATE ON public.character_relations
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at_timestamp();

DROP TRIGGER IF EXISTS contradictions_set_updated_at ON public.contradictions;
CREATE TRIGGER contradictions_set_updated_at
  BEFORE UPDATE ON public.contradictions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at_timestamp();

DROP TRIGGER IF EXISTS usage_counters_set_updated_at ON public.usage_counters;
CREATE TRIGGER usage_counters_set_updated_at
  BEFORE UPDATE ON public.usage_counters
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at_timestamp();

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.works ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.episodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.episode_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.codex_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.character_relations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.codex_changelog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.codex_embeddings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.codex_suggestions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contradictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.analysis_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usage_counters ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS users_access_own_profile ON public.users;
CREATE POLICY users_access_own_profile
  ON public.users
  FOR ALL
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS works_access_owned_records ON public.works;
CREATE POLICY works_access_owned_records
  ON public.works
  FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS episodes_access_owned_works ON public.episodes;
CREATE POLICY episodes_access_owned_works
  ON public.episodes
  FOR ALL
  USING (
    EXISTS (
      SELECT 1
      FROM public.works
      WHERE works.id = episodes.work_id
        AND works.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.works
      WHERE works.id = episodes.work_id
        AND works.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS episode_versions_access_owned_works ON public.episode_versions;
CREATE POLICY episode_versions_access_owned_works
  ON public.episode_versions
  FOR ALL
  USING (
    EXISTS (
      SELECT 1
      FROM public.episodes
      JOIN public.works ON works.id = episodes.work_id
      WHERE episodes.id = episode_versions.episode_id
        AND works.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.episodes
      JOIN public.works ON works.id = episodes.work_id
      WHERE episodes.id = episode_versions.episode_id
        AND works.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS codex_entries_access_owned_works ON public.codex_entries;
CREATE POLICY codex_entries_access_owned_works
  ON public.codex_entries
  FOR ALL
  USING (
    EXISTS (
      SELECT 1
      FROM public.works
      WHERE works.id = codex_entries.work_id
        AND works.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.works
      WHERE works.id = codex_entries.work_id
        AND works.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS character_relations_access_owned_works ON public.character_relations;
CREATE POLICY character_relations_access_owned_works
  ON public.character_relations
  FOR ALL
  USING (
    EXISTS (
      SELECT 1
      FROM public.works
      WHERE works.id = character_relations.work_id
        AND works.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.works
      WHERE works.id = character_relations.work_id
        AND works.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS codex_changelog_access_owned_works ON public.codex_changelog;
CREATE POLICY codex_changelog_access_owned_works
  ON public.codex_changelog
  FOR ALL
  USING (
    EXISTS (
      SELECT 1
      FROM public.codex_entries
      JOIN public.works ON works.id = codex_entries.work_id
      WHERE codex_entries.id = codex_changelog.codex_entry_id
        AND works.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.codex_entries
      JOIN public.works ON works.id = codex_entries.work_id
      WHERE codex_entries.id = codex_changelog.codex_entry_id
        AND works.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS codex_embeddings_access_owned_works ON public.codex_embeddings;
CREATE POLICY codex_embeddings_access_owned_works
  ON public.codex_embeddings
  FOR ALL
  USING (
    EXISTS (
      SELECT 1
      FROM public.works
      WHERE works.id = codex_embeddings.work_id
        AND works.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.works
      WHERE works.id = codex_embeddings.work_id
        AND works.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS codex_suggestions_access_owned_works ON public.codex_suggestions;
CREATE POLICY codex_suggestions_access_owned_works
  ON public.codex_suggestions
  FOR ALL
  USING (
    EXISTS (
      SELECT 1
      FROM public.works
      WHERE works.id = codex_suggestions.work_id
        AND works.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.works
      WHERE works.id = codex_suggestions.work_id
        AND works.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS contradictions_access_owned_works ON public.contradictions;
CREATE POLICY contradictions_access_owned_works
  ON public.contradictions
  FOR ALL
  USING (
    EXISTS (
      SELECT 1
      FROM public.works
      WHERE works.id = contradictions.work_id
        AND works.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.works
      WHERE works.id = contradictions.work_id
        AND works.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS analysis_jobs_access_owned_rows ON public.analysis_jobs;
CREATE POLICY analysis_jobs_access_owned_rows
  ON public.analysis_jobs
  FOR ALL
  USING (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.works
      WHERE works.id = analysis_jobs.work_id
        AND works.user_id = auth.uid()
    )
  )
  WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.works
      WHERE works.id = analysis_jobs.work_id
        AND works.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS notifications_access_owned_rows ON public.notifications;
CREATE POLICY notifications_access_owned_rows
  ON public.notifications
  FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS usage_counters_access_owned_rows ON public.usage_counters;
CREATE POLICY usage_counters_access_owned_rows
  ON public.usage_counters
  FOR ALL
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());
;
