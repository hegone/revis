import type { RelationshipPreset, CodexCategory } from "@/core/types/codex";
import type { RelationshipPresetsRepository } from "../data/relationship-presets-repository";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof import("@/core/db/supabase/server").createServerSupabaseClient>
>;

interface PresetsServiceContext {
  supabaseClient: ServerSupabaseClient;
  presetsRepository: RelationshipPresetsRepository;
}

export async function listAllPresetsForUser(
  context: PresetsServiceContext,
): Promise<{ success: true; data: { presets: RelationshipPreset[] } }> {
  const presets = await context.presetsRepository.listAll(context.supabaseClient);
  return { success: true, data: { presets } };
}

export async function listPresetsForCategoryForUser(
  input: { sourceCategory: CodexCategory },
  context: PresetsServiceContext,
): Promise<{ success: true; data: { presets: RelationshipPreset[] } }> {
  const presets = await context.presetsRepository.listBySourceCategory(
    context.supabaseClient,
    input.sourceCategory,
  );
  return { success: true, data: { presets } };
}
