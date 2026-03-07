import { z } from "zod";

const publicEnvironmentSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
});

export type PublicEnvironment = z.infer<typeof publicEnvironmentSchema>;

const serverEnvironmentSchema = z.object({
  OPENAI_API_KEY: z.string().min(1),
});

const analysisWorkerEnvironmentSchema = z.object({
  ANALYSIS_WORKER_SHARED_SECRET: z.string().min(1),
});

const supabaseServiceRoleEnvironmentSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
});

export type ServerEnvironment = z.infer<typeof serverEnvironmentSchema>;
export type AnalysisWorkerEnvironment = z.infer<
  typeof analysisWorkerEnvironmentSchema
>;
export type SupabaseServiceRoleEnvironment = z.infer<
  typeof supabaseServiceRoleEnvironmentSchema
>;

/**
 * Validates required public environment variables that are safe for client usage.
 */
export function parsePublicEnvironment(
  candidateEnvironment: Partial<Record<string, string | undefined>>,
): PublicEnvironment {
  const parsedEnvironment = publicEnvironmentSchema.safeParse(
    candidateEnvironment,
  );

  if (!parsedEnvironment.success) {
    const invalidKeys = parsedEnvironment.error.issues
      .map((issue) => issue.path.join("."))
      .filter((pathValue) => pathValue.length > 0)
      .join(", ");

    throw new Error(`Invalid public environment variables: ${invalidKeys}`);
  }

  return parsedEnvironment.data;
}

/**
 * Reads and validates the runtime process environment for public variables.
 */
export function getPublicEnvironment(): PublicEnvironment {
  return parsePublicEnvironment({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  });
}

/**
 * Validates required server-only environment variables.
 */
export function parseServerEnvironment(
  candidateEnvironment: Partial<Record<string, string | undefined>>,
): ServerEnvironment {
  const parsedEnvironment = serverEnvironmentSchema.safeParse(
    candidateEnvironment,
  );

  if (!parsedEnvironment.success) {
    const invalidKeys = parsedEnvironment.error.issues
      .map((issue) => issue.path.join("."))
      .filter((pathValue) => pathValue.length > 0)
      .join(", ");

    throw new Error(`Invalid server environment variables: ${invalidKeys}`);
  }

  return parsedEnvironment.data;
}

/**
 * Reads and validates runtime process environment for server-only variables.
 */
export function getServerEnvironment(): ServerEnvironment {
  return parseServerEnvironment({
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
  });
}

/**
 * Validates required environment variables for internal analysis worker routes.
 */
export function parseAnalysisWorkerEnvironment(
  candidateEnvironment: Partial<Record<string, string | undefined>>,
): AnalysisWorkerEnvironment {
  const parsedEnvironment = analysisWorkerEnvironmentSchema.safeParse(
    candidateEnvironment,
  );

  if (!parsedEnvironment.success) {
    const invalidKeys = parsedEnvironment.error.issues
      .map((issue) => issue.path.join("."))
      .filter((pathValue) => pathValue.length > 0)
      .join(", ");

    throw new Error(
      `Invalid analysis worker environment variables: ${invalidKeys}`,
    );
  }

  return parsedEnvironment.data;
}

/**
 * Reads and validates runtime process environment for internal analysis workers.
 */
export function getAnalysisWorkerEnvironment(): AnalysisWorkerEnvironment {
  return parseAnalysisWorkerEnvironment({
    ANALYSIS_WORKER_SHARED_SECRET: process.env.ANALYSIS_WORKER_SHARED_SECRET,
  });
}

/**
 * Validates required environment variables for service-role Supabase access.
 */
export function parseSupabaseServiceRoleEnvironment(
  candidateEnvironment: Partial<Record<string, string | undefined>>,
): SupabaseServiceRoleEnvironment {
  const parsedEnvironment = supabaseServiceRoleEnvironmentSchema.safeParse(
    candidateEnvironment,
  );

  if (!parsedEnvironment.success) {
    const invalidKeys = parsedEnvironment.error.issues
      .map((issue) => issue.path.join("."))
      .filter((pathValue) => pathValue.length > 0)
      .join(", ");

    throw new Error(
      `Invalid Supabase service role environment variables: ${invalidKeys}`,
    );
  }

  return parsedEnvironment.data;
}

/**
 * Reads and validates runtime process environment for the Supabase service role client.
 */
export function getSupabaseServiceRoleEnvironment(): SupabaseServiceRoleEnvironment {
  return parseSupabaseServiceRoleEnvironment({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  });
}
