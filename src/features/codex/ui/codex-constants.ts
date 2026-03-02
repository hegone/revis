import type { CodexCategory } from "@/core/types/codex";

export const GRADE_OPTIONS = ["F", "E", "D", "C", "B", "A", "S", "SS", "SSS", "?"] as const;

export interface CategoryField {
  key: string;
  label: string;
  multiline?: boolean;
  pills?: boolean;
  placeholder?: string;
}

export const CATEGORY_FIELDS: Record<CodexCategory, CategoryField[]> = {
  character: [
    { key: "appearance", label: "외모", pills: true, placeholder: "Enter로 추가" },
    { key: "age", label: "나이" },
    { key: "personality", label: "성격", pills: true, placeholder: "Enter로 추가" },
    { key: "affiliation", label: "소속", pills: true, placeholder: "Enter로 추가" },
    { key: "skills", label: "스킬", pills: true, placeholder: "Enter로 추가" },
  ],
  place: [
    { key: "location", label: "위치" },
    { key: "feature", label: "특징" },
    { key: "atmosphere", label: "분위기" },
  ],
  item: [
    { key: "ability", label: "능력" },
    { key: "origin", label: "유래" },
    { key: "sideEffect", label: "부작용" },
  ],
  skill: [
    { key: "user", label: "사용자" },
    { key: "effect", label: "효과" },
    { key: "condition", label: "발동 조건" },
    { key: "cooldown", label: "쿨타임" },
  ],
  organization: [
    { key: "leader", label: "수장" },
    { key: "scale", label: "규모" },
    { key: "feature", label: "특징" },
    { key: "base", label: "근거지" },
  ],
  event: [],
  custom: [],
};

export interface CodexTemplate {
  id: string;
  label: string;
  description: string;
  defaults: {
    grade?: string;
    status?: "confirmed" | "draft";
    attributes?: Record<string, unknown>;
  };
}

export const CATEGORY_TEMPLATES: Partial<Record<CodexCategory, CodexTemplate[]>> = {
  character: [
    {
      id: "protagonist",
      label: "주인공 템플릿",
      description: "등급 A, 확정 상태로 시작",
      defaults: { grade: "A", status: "confirmed", attributes: {} },
    },
    {
      id: "supporting",
      label: "조연 템플릿",
      description: "등급 C로 시작",
      defaults: { grade: "C", status: "draft", attributes: {} },
    },
  ],
};
