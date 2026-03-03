import type { RelationPresetKey } from "@/core/types/codex";
import { getRelationPreset } from "@/features/codex/relations/relation-presets";

export function validateRelationProperties(
  presetKey: RelationPresetKey,
  properties: Record<string, unknown>,
): { valid: true } | { valid: false; error: string } {
  const preset = getRelationPreset(presetKey);
  const schema = preset.propertyFields;

  const allowedKeys = new Set(schema.map((field) => field.key));
  for (const key of Object.keys(properties)) {
    if (!allowedKeys.has(key)) {
      return { valid: false, error: `허용되지 않는 관계 속성: ${key}` };
    }
  }

  for (const field of schema) {
    const value = properties[field.key];
    if (value === undefined || value === null || value === "") {
      if (field.required) {
        return { valid: false, error: `${field.label}을(를) 입력해주세요.` };
      }
      continue;
    }

    switch (field.type) {
      case "text":
        if (typeof value !== "string") {
          return { valid: false, error: `${field.label}은(는) 문자열이어야 합니다.` };
        }
        break;
      case "number":
        if (typeof value !== "number") {
          return { valid: false, error: `${field.label}은(는) 숫자여야 합니다.` };
        }
        break;
      case "boolean":
        if (typeof value !== "boolean") {
          return { valid: false, error: `${field.label}은(는) 참/거짓 값이어야 합니다.` };
        }
        break;
      case "select":
        if (typeof value !== "string" || !field.options?.includes(value)) {
          return { valid: false, error: `${field.label}은(는) 유효한 선택지여야 합니다.` };
        }
        break;
    }
  }

  return { valid: true };
}

