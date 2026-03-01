"use server";

// Re-export works actions needed by editor components.
// This preserves the "no cross-feature imports" boundary:
// editor UI → editor/actions → works/actions (server-only re-export)
export {
  createEpisodeAction,
  deleteEpisodeAction,
  reorderEpisodesAction,
  updateEpisodeAction,
  updateEpisodeStatusAction,
} from "@/features/works/actions";
