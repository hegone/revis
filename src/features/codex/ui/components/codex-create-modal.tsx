"use client";

import { useState, useCallback } from "react";
import { ArrowLeft } from "lucide-react";
import type { CodexCategory, CodexEntry } from "@/core/types/codex";
import { Modal } from "@/core/ui/modal";
import { Button } from "@/core/ui/button";
import { useToast } from "@/core/ui/toast";
import { CategoryIcon, getCategoryLabel } from "@/features/codex/ui/components/category-icon";
import { createCodexEntryAction } from "@/features/codex/actions";
import { cn } from "@/core/utils/cn";

interface CodexCreateModalProps {
  open: boolean;
  onClose: () => void;
  onCreated: (entry: CodexEntry) => void;
  workId: string;
}

const CATEGORIES: { value: CodexCategory; description: string }[] = [
  { value: "character", description: "등장인물의 외모, 성격, 스킬 등" },
  { value: "place", description: "배경이 되는 장소, 지역" },
  { value: "item", description: "무기, 도구, 아티팩트 등" },
  { value: "skill", description: "능력, 마법, 기술 등" },
  { value: "organization", description: "조직, 문파, 길드 등" },
  { value: "event", description: "주요 사건, 이벤트" },
  { value: "custom", description: "기타 자유 설정" },
];

const GRADE_OPTIONS = ["F", "E", "D", "C", "B", "A", "S", "SS", "SSS", "?"];

const CATEGORY_FIELDS: Record<CodexCategory, { key: string; label: string; multiline?: boolean }[]> = {
  character: [
    { key: "appearance", label: "외모" },
    { key: "age", label: "나이" },
    { key: "personality", label: "성격" },
    { key: "affiliation", label: "소속" },
    { key: "skills", label: "스킬 (쉼표 구분)", multiline: true },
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

export function CodexCreateModal({ open, onClose, onCreated, workId }: CodexCreateModalProps) {
  const { addToast } = useToast();
  const [step, setStep] = useState<0 | 1>(0);
  const [selectedCategory, setSelectedCategory] = useState<CodexCategory | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [grade, setGrade] = useState("");
  const [speechSamples, setSpeechSamples] = useState("");
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [firstEpisode, setFirstEpisode] = useState("");
  const [lastEpisode, setLastEpisode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const resetForm = useCallback(() => {
    setStep(0);
    setSelectedCategory(null);
    setName("");
    setDescription("");
    setGrade("");
    setSpeechSamples("");
    setFieldValues({});
    setFirstEpisode("");
    setLastEpisode("");
    setErrorMessage("");
  }, []);

  const handleClose = useCallback(() => {
    resetForm();
    onClose();
  }, [resetForm, onClose]);

  const handleCategorySelect = useCallback((category: CodexCategory) => {
    setSelectedCategory(category);
    setStep(1);
    setFieldValues({});
  }, []);

  const handleFieldChange = useCallback((key: string, value: string) => {
    setFieldValues((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!selectedCategory) return;
    if (!name.trim()) {
      setErrorMessage("설정 이름을 입력해주세요.");
      return;
    }

    setSubmitting(true);
    setErrorMessage("");

    const attributes: Record<string, unknown> = {};
    if (grade) attributes.grade = grade;

    const fields = CATEGORY_FIELDS[selectedCategory];
    for (const field of fields) {
      const value = fieldValues[field.key]?.trim();
      if (!value) continue;
      if (field.key === "skills") {
        attributes.skills = value.split(/[,，\n]/).map((s) => s.trim()).filter(Boolean);
      } else {
        attributes[field.key] = value;
      }
    }

    const samples = speechSamples
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);

    const actionResult = await createCodexEntryAction({
      workId,
      category: selectedCategory,
      name: name.trim(),
      description: description.trim() || undefined,
      attributes: Object.keys(attributes).length > 0 ? attributes : undefined,
      speechSamples: samples.length > 0 ? samples : undefined,
      firstEpisode: firstEpisode ? parseInt(firstEpisode, 10) : undefined,
      lastEpisode: lastEpisode ? parseInt(lastEpisode, 10) : undefined,
    });

    setSubmitting(false);

    if (actionResult.success) {
      addToast("설정이 등록되었습니다.", "success");
      onCreated(actionResult.data.entry);
      handleClose();
    } else {
      const errorCode = actionResult.error.code;
      if (errorCode === "PLAN_LIMIT_EXCEEDED") {
        setErrorMessage("플랜 한도에 도달했습니다. 업그레이드를 고려해주세요.");
      } else {
        setErrorMessage(actionResult.error.message);
      }
    }
  }, [
    selectedCategory, name, description, grade, fieldValues, speechSamples,
    firstEpisode, lastEpisode, workId, addToast, onCreated, handleClose,
  ]);

  return (
    <Modal open={open} onClose={handleClose} maxWidth="md" ariaLabel="새 설정 등록">
      <div className="p-5">
        {step === 0 ? (
          <>
            <h2 className="mb-4 text-lg font-bold text-ink">새 설정 등록</h2>
            <p className="mb-4 text-sm text-ink-muted">카테고리를 선택해주세요.</p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => handleCategorySelect(cat.value)}
                  className="flex flex-col items-center gap-2 rounded-xl border border-border bg-surface p-4 text-center transition-all hover:border-coral hover:shadow-sm"
                >
                  <CategoryIcon category={cat.value} size={24} showBackground />
                  <span className="text-sm font-medium text-ink">
                    {getCategoryLabel(cat.value)}
                  </span>
                  <span className="text-xs text-ink-muted">{cat.description}</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            {/* Step 1: Category form */}
            <div className="mb-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setStep(0)}
                className="rounded-md p-1 text-ink-muted hover:bg-bg-alt hover:text-ink"
              >
                <ArrowLeft size={18} />
              </button>
              <CategoryIcon category={selectedCategory!} size={18} showBackground />
              <h2 className="text-lg font-bold text-ink">
                {getCategoryLabel(selectedCategory!)} 등록
              </h2>
            </div>

            <div className="space-y-3">
              {/* Name (required) */}
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-muted">
                  이름 <span className="text-coral">*</span>
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="설정 이름"
                  className="h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
                />
              </div>

              {/* Description */}
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-muted">설명</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="간단한 설명"
                  rows={2}
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
                />
              </div>

              {/* Grade selector */}
              <div>
                <label className="mb-1 block text-xs font-medium text-ink-muted">등급</label>
                <div className="flex flex-wrap gap-1">
                  {GRADE_OPTIONS.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGrade(grade === g ? "" : g)}
                      className={cn(
                        "rounded-md px-2 py-1 font-mono text-xs font-bold transition-colors",
                        grade === g
                          ? "bg-coral text-white"
                          : "bg-bg-alt text-ink-muted hover:bg-border",
                      )}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              {/* Category-specific fields */}
              {selectedCategory && CATEGORY_FIELDS[selectedCategory].map((field) => (
                <div key={field.key}>
                  <label className="mb-1 block text-xs font-medium text-ink-muted">
                    {field.label}
                  </label>
                  {field.multiline ? (
                    <textarea
                      value={fieldValues[field.key] ?? ""}
                      onChange={(e) => handleFieldChange(field.key, e.target.value)}
                      placeholder={field.label}
                      rows={2}
                      className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
                    />
                  ) : (
                    <input
                      type="text"
                      value={fieldValues[field.key] ?? ""}
                      onChange={(e) => handleFieldChange(field.key, e.target.value)}
                      placeholder={field.label}
                      className="h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
                    />
                  )}
                </div>
              ))}

              {/* Speech samples (character only) */}
              {selectedCategory === "character" && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-ink-muted">
                    말투 샘플 (줄바꿈으로 구분)
                  </label>
                  <textarea
                    value={speechSamples}
                    onChange={(e) => setSpeechSamples(e.target.value)}
                    placeholder={'"이런 식으로 말해요."\n"두 번째 샘플"'}
                    rows={3}
                    className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
                  />
                </div>
              )}

              {/* Episode range */}
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="mb-1 block text-xs font-medium text-ink-muted">
                    첫 등장 회차
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={firstEpisode}
                    onChange={(e) => setFirstEpisode(e.target.value)}
                    placeholder="1"
                    className="h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
                  />
                </div>
                <div className="flex-1">
                  <label className="mb-1 block text-xs font-medium text-ink-muted">
                    마지막 등장 회차
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={lastEpisode}
                    onChange={(e) => setLastEpisode(e.target.value)}
                    placeholder="최근"
                    className="h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
                  />
                </div>
              </div>
            </div>

            {/* Error message */}
            {errorMessage && (
              <div className="mt-3 rounded-lg bg-error/10 px-3 py-2 text-sm text-error">
                {errorMessage}
              </div>
            )}

            {/* Submit */}
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={handleClose}>
                취소
              </Button>
              <Button
                variant="coral"
                size="sm"
                onClick={handleSubmit}
                disabled={submitting || !name.trim()}
              >
                {submitting ? "등록 중…" : "등록"}
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
