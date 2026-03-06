import type { CodexCategory } from "@/core/types/codex";

export const GRADE_OPTIONS = ["F", "E", "D", "C", "B", "A", "S", "SS", "SSS", "?"] as const;

export interface CategoryGroup {
  label: string;
  categories: CodexCategory[];
}

export const CATEGORY_GROUPS: CategoryGroup[] = [
  {
    label: "인물 · 세력",
    categories: ["character", "organization", "faction", "race"],
  },
  {
    label: "세계 · 공간",
    categories: ["place", "timeline", "event"],
  },
  {
    label: "능력 · 사물",
    categories: ["item", "skill", "rule", "title", "quest"],
  },
];

export const CATEGORY_HINT: Record<CodexCategory, string> = {
  character: "주인공, 조연, 악역",
  place: "도시, 던전, 왕궁",
  item: "무기, 포션, 유물",
  skill: "마법, 무공, 고유기",
  organization: "길드, 상단, 기사단",
  event: "전쟁, 축제, 사건",
  faction: "국가, 진영, 종파",
  race: "엘프, 드래곤, 마족",
  rule: "마나 법칙, 계약 조건",
  timeline: "연대기, 시대 구분",
  quest: "의뢰, 미션, 시련",
  title: "작위, 별명, 호칭",
};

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
    { key: "traits", label: "특징", pills: true, placeholder: "Enter로 추가" },
  ],
  place: [
    { key: "location", label: "위치" },
    { key: "traits", label: "특징", pills: true, placeholder: "Enter로 추가" },
    { key: "atmosphere", label: "분위기" },
  ],
  item: [
    { key: "ability", label: "능력" },
    { key: "origin", label: "유래" },
    { key: "sideEffect", label: "부작용" },
    { key: "traits", label: "특징", pills: true, placeholder: "Enter로 추가" },
  ],
  skill: [
    { key: "effect", label: "효과" },
    { key: "condition", label: "발동 조건" },
    { key: "cooldown", label: "쿨타임" },
    { key: "traits", label: "특징", pills: true, placeholder: "Enter로 추가" },
  ],
  organization: [
    { key: "scale", label: "규모" },
    { key: "traits", label: "특징", pills: true, placeholder: "Enter로 추가" },
    { key: "base", label: "근거지" },
  ],
  event: [
    { key: "traits", label: "특징", pills: true, placeholder: "Enter로 추가" },
  ],
  faction: [
    { key: "territory", label: "영토" },
    { key: "scale", label: "규모" },
    { key: "ideology", label: "이념" },
    { key: "traits", label: "특징", pills: true, placeholder: "Enter로 추가" },
  ],
  race: [
    { key: "lifespan", label: "수명" },
    { key: "habitat", label: "서식지" },
    { key: "ability", label: "고유 능력" },
    { key: "traits", label: "특징", pills: true, placeholder: "Enter로 추가" },
  ],
  rule: [
    { key: "scope", label: "적용 범위" },
    { key: "condition", label: "발동 조건" },
    { key: "exception", label: "예외" },
    { key: "traits", label: "특징", pills: true, placeholder: "Enter로 추가" },
  ],
  timeline: [
    { key: "period", label: "시기" },
    { key: "keyEvent", label: "주요 사건" },
    { key: "traits", label: "특징", pills: true, placeholder: "Enter로 추가" },
  ],
  quest: [
    { key: "objective", label: "목표" },
    { key: "reward", label: "보상" },
    { key: "condition", label: "달성 조건" },
    { key: "traits", label: "특징", pills: true, placeholder: "Enter로 추가" },
  ],
  title: [
    { key: "rank", label: "등급" },
    { key: "requirement", label: "획득 조건" },
    { key: "traits", label: "특징", pills: true, placeholder: "Enter로 추가" },
  ],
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
