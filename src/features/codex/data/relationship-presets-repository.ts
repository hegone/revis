import { z } from "zod";
import type { RelationshipPreset, CodexCategory } from "@/core/types/codex";
import { relationshipPresetRecordSchema } from "@/core/types/codex";
import { createRepositoryError } from "@/core/db/create-repository-error";
import { RepositoryError } from "@/core/db/repository-error";

type ServerSupabaseClient = Awaited<
  ReturnType<typeof import("@/core/db/supabase/server").createServerSupabaseClient>
>;

function mapPresetRecord(
  record: z.infer<typeof relationshipPresetRecordSchema>,
): RelationshipPreset {
  return {
    id: record.id,
    slug: record.slug,
    sourceCategory: record.source_category,
    targetCategory: record.target_category,
    label: record.label,
    reverseLabel: record.reverse_label,
    metaSchema: record.meta_schema,
    sortOrder: record.sort_order,
    isActive: record.is_active,
    createdAt: record.created_at,
  };
}

function parsePresetRows(data: unknown[]): RelationshipPreset[] {
  return data.map((row) => {
    const parsed = relationshipPresetRecordSchema.safeParse(row);
    if (!parsed.success) {
      throw new RepositoryError("PARSE_FAILED", "Invalid preset record");
    }
    return mapPresetRecord(parsed.data);
  });
}

export interface RelationshipPresetsRepository {
  listAll: (supabaseClient: ServerSupabaseClient) => Promise<RelationshipPreset[]>;
  listBySourceCategory: (
    supabaseClient: ServerSupabaseClient,
    category: CodexCategory,
  ) => Promise<RelationshipPreset[]>;
  getBySlug: (
    supabaseClient: ServerSupabaseClient,
    slug: string,
  ) => Promise<RelationshipPreset | null>;
  getById: (
    supabaseClient: ServerSupabaseClient,
    id: string,
  ) => Promise<RelationshipPreset | null>;
}

export const relationshipPresetsRepository: RelationshipPresetsRepository = {
  async listAll(supabaseClient) {
    const { data, error } = await supabaseClient
      .from("relationship_presets")
      .select("*")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });

    if (error) {
      throw createRepositoryError("QUERY_FAILED", "Failed to list relationship presets", error);
    }

    return parsePresetRows(data ?? []);
  },

  async listBySourceCategory(supabaseClient, category) {
    const { data, error } = await supabaseClient
      .from("relationship_presets")
      .select("*")
      .eq("is_active", true)
      .or(`source_category.eq.${category},source_category.eq.*`)
      .order("sort_order", { ascending: true });

    if (error) {
      throw createRepositoryError("QUERY_FAILED", "Failed to list presets by category", error);
    }

    return parsePresetRows(data ?? []);
  },

  async getBySlug(supabaseClient, slug) {
    const { data, error } = await supabaseClient
      .from("relationship_presets")
      .select("*")
      .eq("slug", slug)
      .maybeSingle();

    if (error) {
      throw createRepositoryError("QUERY_FAILED", "Failed to get preset by slug", error);
    }
    if (!data) return null;

    const parsed = relationshipPresetRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError("PARSE_FAILED", "Invalid preset record");
    }
    return mapPresetRecord(parsed.data);
  },

  async getById(supabaseClient, id) {
    const { data, error } = await supabaseClient
      .from("relationship_presets")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      throw createRepositoryError("QUERY_FAILED", "Failed to get preset by id", error);
    }
    if (!data) return null;

    const parsed = relationshipPresetRecordSchema.safeParse(data);
    if (!parsed.success) {
      throw new RepositoryError("PARSE_FAILED", "Invalid preset record");
    }
    return mapPresetRecord(parsed.data);
  },
};
