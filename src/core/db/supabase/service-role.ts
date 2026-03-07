import { cache } from "react";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/core/types/supabase.generated";
import { getSupabaseServiceRoleEnvironment } from "@/core/config/env";

/**
 * Creates a server-only Supabase client that uses the service role key.
 *
 * This client must stay inside trusted server boundaries only.
 */
export const createServiceRoleSupabaseClient = cache(() => {
  const environment = getSupabaseServiceRoleEnvironment();

  return createClient<Database>(
    environment.NEXT_PUBLIC_SUPABASE_URL,
    environment.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    },
  );
});
