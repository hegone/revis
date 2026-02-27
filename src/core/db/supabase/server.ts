import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getPublicEnvironment } from "@/core/config/env";
import { getSupabaseSessionCookieOptions } from "@/core/db/supabase/cookie-options";

/**
 * Creates a request-scoped server Supabase client backed by Next.js cookies.
 */
export async function createServerSupabaseClient() {
  const publicEnvironment = getPublicEnvironment();
  const cookieStore = await cookies();

  return createServerClient(
    publicEnvironment.NEXT_PUBLIC_SUPABASE_URL,
    publicEnvironment.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookieOptions: getSupabaseSessionCookieOptions(),
      cookies: {
        get(name) {
          return cookieStore.get(name)?.value;
        },
        set(name, value, options) {
          cookieStore.set({ name, value, ...options });
        },
        remove(name, options) {
          cookieStore.set({ name, value: "", ...options, maxAge: 0 });
        },
      },
    },
  );
}
