CREATE OR REPLACE FUNCTION public.sync_public_user_from_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  candidate_email TEXT;
  candidate_name TEXT;
  candidate_avatar_url TEXT;
BEGIN
  candidate_email := COALESCE(NEW.email, NEW.id::text || '@unknown.local');
  candidate_name := COALESCE(
    NULLIF(NEW.raw_user_meta_data ->> 'full_name', ''),
    NULLIF(NEW.raw_user_meta_data ->> 'name', ''),
    NULLIF(NEW.raw_user_meta_data ->> 'nickname', '')
  );
  candidate_avatar_url := COALESCE(
    NULLIF(NEW.raw_user_meta_data ->> 'avatar_url', ''),
    NULLIF(NEW.raw_user_meta_data ->> 'picture', '')
  );

  INSERT INTO public.users (
    id,
    email,
    name,
    avatar_url,
    plan,
    created_at,
    updated_at
  )
  VALUES (
    NEW.id,
    candidate_email,
    candidate_name,
    candidate_avatar_url,
    'free',
    now(),
    now()
  )
  ON CONFLICT (id)
  DO UPDATE SET
    email = EXCLUDED.email,
    name = COALESCE(EXCLUDED.name, public.users.name),
    avatar_url = COALESCE(EXCLUDED.avatar_url, public.users.avatar_url),
    updated_at = now();

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.sync_public_user_from_auth_user();

INSERT INTO public.users (
  id,
  email,
  name,
  avatar_url,
  plan,
  created_at,
  updated_at
)
SELECT
  auth_user.id,
  COALESCE(auth_user.email, auth_user.id::text || '@unknown.local'),
  COALESCE(
    NULLIF(auth_user.raw_user_meta_data ->> 'full_name', ''),
    NULLIF(auth_user.raw_user_meta_data ->> 'name', ''),
    NULLIF(auth_user.raw_user_meta_data ->> 'nickname', '')
  ),
  COALESCE(
    NULLIF(auth_user.raw_user_meta_data ->> 'avatar_url', ''),
    NULLIF(auth_user.raw_user_meta_data ->> 'picture', '')
  ),
  'free',
  now(),
  now()
FROM auth.users AS auth_user
ON CONFLICT (id)
DO UPDATE SET
  email = EXCLUDED.email,
  name = COALESCE(EXCLUDED.name, public.users.name),
  avatar_url = COALESCE(EXCLUDED.avatar_url, public.users.avatar_url),
  updated_at = now();;
