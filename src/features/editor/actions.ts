"use server";

// Delegate to works actions. "use server" files require async function exports
// — bare re-exports are not allowed. This preserves the architecture boundary:
// editor UI → editor/actions → works/actions
import {
  createEpisodeAction as _createEpisodeAction,
  deleteEpisodeAction as _deleteEpisodeAction,
  reorderEpisodesAction as _reorderEpisodesAction,
  updateEpisodeAction as _updateEpisodeAction,
  updateEpisodeStatusAction as _updateEpisodeStatusAction,
} from "@/features/works/actions";

export async function createEpisodeAction(input: unknown) {
  return _createEpisodeAction(input);
}

export async function deleteEpisodeAction(input: unknown) {
  return _deleteEpisodeAction(input);
}

export async function reorderEpisodesAction(input: unknown) {
  return _reorderEpisodesAction(input);
}

export async function updateEpisodeAction(input: unknown) {
  return _updateEpisodeAction(input);
}

export async function updateEpisodeStatusAction(input: unknown) {
  return _updateEpisodeStatusAction(input);
}
