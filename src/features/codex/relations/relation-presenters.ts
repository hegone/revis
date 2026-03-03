import type { CodexEntryLink, RelationPresetKey } from "@/core/types/codex";
import { getRelationPreset } from "@/features/codex/relations/relation-presets";

export function getDisplayLabelForEntryPerspective(
  link: Pick<CodexEntryLink, "fromEntryId" | "toEntryId" | "presetKey">,
  currentEntryId: string,
): string {
  const preset = getRelationPreset(link.presetKey);
  const isOutgoing = link.fromEntryId === currentEntryId;
  return isOutgoing ? preset.label : preset.reverseLabel;
}

export function getPropertyChips(
  presetKey: RelationPresetKey,
  properties: Record<string, unknown>,
): string[] {
  const preset = getRelationPreset(presetKey);
  const chips: string[] = [];

  for (const field of preset.propertyFields) {
    const value = properties[field.key];
    if (value === undefined || value === null || value === "") continue;
    chips.push(`${field.label}: ${String(value)}`);
  }

  return chips;
}
