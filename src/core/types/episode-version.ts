import { z } from "zod";

/**
 * Represents supported episode version snapshot triggers.
 */
export const episodeVersionTriggerSchema = z.enum([
  "manual",
  "autosave",
  "status_change",
  "analysis",
  "pre_rollback",
]);

/**
 * Parses an `episode_versions` row for metadata-only fetches.
 */
export const episodeVersionMetadataRecordSchema = z.object({
  id: z.string().uuid(),
  episode_id: z.string().uuid(),
  version_no: z.number().int().positive(),
  char_count: z.number().int().nonnegative(),
  trigger: z.string().nullable(),
  created_at: z.string(),
});

/**
 * Parses an `episode_versions` row when snapshot contents are required.
 */
export const episodeVersionSnapshotRecordSchema = episodeVersionMetadataRecordSchema.extend({
  content_json: z.unknown(),
  content_text: z.string(),
});

/**
 * Represents a snapshot trigger value.
 */
export type EpisodeVersionTrigger = z.infer<typeof episodeVersionTriggerSchema>;

/**
 * Represents episode version metadata for UI history lists.
 */
export interface EpisodeVersionMetadata {
  id: string;
  episodeId: string;
  versionNo: number;
  charCount: number;
  trigger: EpisodeVersionTrigger | null;
  createdAt: string;
}

/**
 * Represents a version snapshot with contents (used for rollback).
 */
export interface EpisodeVersionSnapshot extends EpisodeVersionMetadata {
  contentJson: unknown;
  contentText: string;
}

