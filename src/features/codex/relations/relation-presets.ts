import type {
  CodexCategory,
  RelationPreset,
  RelationPresetKey,
  RelationPropertyField,
} from "@/core/types/codex";

const PROFICIENCY_OPTIONS = ["입문", "초급", "중급", "상급", "극"] as const;

function presetsForAllCategories(): CodexCategory[] {
  return [
    "character",
    "place",
    "item",
    "skill",
    "organization",
    "event",
    "faction",
    "race",
    "rule",
    "timeline",
    "quest",
    "title",
  ];
}

const PROPERTY_FIELDS: Record<string, RelationPropertyField> = {
  role: { key: "role", label: "직책", type: "text" },
  proficiency: {
    key: "proficiency",
    label: "숙련도",
    type: "select",
    options: [...PROFICIENCY_OPTIONS],
  },
  condition: { key: "condition", label: "조건", type: "text" },
};

export const RELATION_PRESETS: readonly RelationPreset[] = [
  {
    key: "belongs_to",
    label: "소속",
    reverseLabel: "구성원",
    fromCategories: ["character", "faction"],
    toCategories: ["organization", "faction"],
    propertyFields: [PROPERTY_FIELDS.role],
  },
  {
    key: "has_skill",
    label: "보유 스킬",
    reverseLabel: "사용자",
    fromCategories: ["character"],
    toCategories: ["skill"],
    propertyFields: [PROPERTY_FIELDS.proficiency],
  },
  {
    key: "participates_in",
    label: "참여",
    reverseLabel: "참여자",
    fromCategories: ["character", "organization", "faction"],
    toCategories: ["event"],
    propertyFields: [PROPERTY_FIELDS.role],
  },
  {
    key: "holds_title",
    label: "칭호 보유",
    reverseLabel: "보유자",
    fromCategories: ["character", "organization", "faction"],
    toCategories: ["title"],
    propertyFields: [],
  },
  {
    key: "obtained_at",
    label: "획득 위치",
    reverseLabel: "획득 대상",
    fromCategories: ["skill", "item", "quest", "event"],
    toCategories: ["place"],
    propertyFields: [PROPERTY_FIELDS.condition],
  },
  {
    key: "related",
    label: "관련",
    reverseLabel: "관련",
    fromCategories: presetsForAllCategories(),
    toCategories: presetsForAllCategories(),
    propertyFields: [],
  },
] as const;

export function getRelationPreset(key: RelationPresetKey): RelationPreset {
  const found = RELATION_PRESETS.find((preset) => preset.key === key);
  if (!found) {
    throw new Error(`RELATION_PRESET_NOT_FOUND:${key}`);
  }
  return found;
}

export function getAllowedPresetsForEntryPair(
  fromCategory: CodexCategory,
  toCategory: CodexCategory,
): RelationPreset[] {
  return RELATION_PRESETS.filter(
    (preset) =>
      preset.fromCategories.includes(fromCategory) &&
      preset.toCategories.includes(toCategory),
  );
}
