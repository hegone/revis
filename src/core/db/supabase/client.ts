import { createBrowserClient } from "@supabase/ssr";
import { getPublicEnvironment } from "@/core/config/env";

/**
 * Creates a browser Supabase client using validated public environment values.
 */
export function createBrowserSupabaseClient() {
  const publicEnvironment = getPublicEnvironment();

  return createBrowserClient(
    publicEnvironment.NEXT_PUBLIC_SUPABASE_URL,
    publicEnvironment.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}
