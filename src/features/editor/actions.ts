"use server";

// Delegate to works actions. "use server" files require async function exports
// — bare re-exports are not allowed. This preserves the architecture boundary:
// editor UI → editor/actions → works/actions
// TODO(hegone): Revisit shared episode action placement once editor/works boundary stabilizes.
import {
  createEpisodeAction as _createEpisodeAction,
  deleteEpisodeAction as _deleteEpisodeAction,
  reorderEpisodesAction as _reorderEpisodesAction,
  updateEpisodeAction as _updateEpisodeAction,
  updateEpisodeStatusAction as _updateEpisodeStatusAction,
} from "@/features/works/actions";

export async function createEpisodeAction(
  input: Parameters<typeof _createEpisodeAction>[0],
): ReturnType<typeof _createEpisodeAction> {
  return _createEpisodeAction(input);
}

export async function deleteEpisodeAction(
  input: Parameters<typeof _deleteEpisodeAction>[0],
): ReturnType<typeof _deleteEpisodeAction> {
  return _deleteEpisodeAction(input);
}

export async function reorderEpisodesAction(
  input: Parameters<typeof _reorderEpisodesAction>[0],
): ReturnType<typeof _reorderEpisodesAction> {
  return _reorderEpisodesAction(input);
}

export async function updateEpisodeAction(
  input: Parameters<typeof _updateEpisodeAction>[0],
): ReturnType<typeof _updateEpisodeAction> {
  return _updateEpisodeAction(input);
}

export async function updateEpisodeStatusAction(
  input: Parameters<typeof _updateEpisodeStatusAction>[0],
): ReturnType<typeof _updateEpisodeStatusAction> {
  return _updateEpisodeStatusAction(input);
}
