"use client";

import { useState, useCallback } from "react";
import type { CodexEntry, CodexCategory } from "@/core/types/codex";
import { Modal } from "@/core/ui/modal";
import { Button } from "@/core/ui/button";
import { useToast } from "@/core/ui/toast";
import { CategoryIcon, getCategoryLabel } from "@/features/codex/ui/components/category-icon";
import { updateCodexEntryAction } from "@/features/codex/actions";
import { cn } from "@/core/utils/cn";

interface CodexEditModalProps {
  open: boolean;
  onClose: () => void;
  onUpdated: (entry: CodexEntry) => void;
  entry: CodexEntry;
  workId: string;
}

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

function getFieldValue(attrs: Record<string, unknown>, key: string): string {
  const val = attrs[key];
  if (Array.isArray(val)) return val.join(", ");
  if (typeof val === "string") return val;
  return "";
}

export function CodexEditModal({ open, onClose, onUpdated, entry, workId }: CodexEditModalProps) {
  const { addToast } = useToast();
  const attrs = entry.attributes as Record<string, unknown>;

  const [name, setName] = useState(entry.name);
  const [description, setDescription] = useState(entry.description ?? "");
  const [grade, setGrade] = useState((attrs.grade as string) ?? "");
  const [speechSamples, setSpeechSamples] = useState(entry.speechSamples.join("\n"));
  const [fieldValues, setFieldValues] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    const fields = CATEGORY_FIELDS[entry.category];
    for (const field of fields) {
      initial[field.key] = getFieldValue(attrs, field.key);
    }
    return initial;
  });
  const [firstEpisode, setFirstEpisode] = useState(
    entry.firstEpisode?.toString() ?? "",
  );
  const [lastEpisode, setLastEpisode] = useState(
    entry.lastEpisode?.toString() ?? "",
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleFieldChange = useCallback((key: string, value: string) => {
    setFieldValues((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!name.trim()) {
      setErrorMessage("설정 이름을 입력해주세요.");
      return;
    }

    setSubmitting(true);
    setErrorMessage("");

    const attributes: Record<string, unknown> = {};
    if (grade) attributes.grade = grade;

    const fields = CATEGORY_FIELDS[entry.category];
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

    const actionResult = await updateCodexEntryAction({
      workId,
      entryId: entry.id,
      name: name.trim(),
      description: description.trim() || undefined,
      attributes: Object.keys(attributes).length > 0 ? attributes : undefined,
      speechSamples: samples.length > 0 ? samples : undefined,
      firstEpisode: firstEpisode ? parseInt(firstEpisode, 10) : null,
      lastEpisode: lastEpisode ? parseInt(lastEpisode, 10) : null,
    });

    setSubmitting(false);

    if (actionResult.success) {
      addToast("설정이 수정되었습니다.", "success");
      onUpdated(actionResult.data.entry);
      onClose();
    } else {
      setErrorMessage(actionResult.error.message);
    }
  }, [
    name, description, grade, fieldValues, speechSamples, firstEpisode, lastEpisode,
    entry, workId, addToast, onUpdated, onClose,
  ]);

  return (
    <Modal open={open} onClose={onClose} maxWidth="md" ariaLabel="설정 수정">
      <div className="p-5">
        <div className="mb-4 flex items-center gap-2">
          <CategoryIcon category={entry.category} size={18} showBackground />
          <h2 className="text-lg font-bold text-ink">
            {getCategoryLabel(entry.category)} 수정
          </h2>
        </div>

        <div className="space-y-3">
          {/* Name */}
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-muted">
              이름 <span className="text-coral">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
            />
          </div>

          {/* Description */}
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-muted">설명</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
            />
          </div>

          {/* Grade */}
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
          {CATEGORY_FIELDS[entry.category].map((field) => (
            <div key={field.key}>
              <label className="mb-1 block text-xs font-medium text-ink-muted">
                {field.label}
              </label>
              {field.multiline ? (
                <textarea
                  value={fieldValues[field.key] ?? ""}
                  onChange={(e) => handleFieldChange(field.key, e.target.value)}
                  rows={2}
                  className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
                />
              ) : (
                <input
                  type="text"
                  value={fieldValues[field.key] ?? ""}
                  onChange={(e) => handleFieldChange(field.key, e.target.value)}
                  className="h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
                />
              )}
            </div>
          ))}

          {/* Speech samples (character only) */}
          {entry.category === "character" && (
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-muted">
                말투 샘플 (줄바꿈으로 구분)
              </label>
              <textarea
                value={speechSamples}
                onChange={(e) => setSpeechSamples(e.target.value)}
                rows={3}
                className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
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
                className="h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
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
                className="h-9 w-full rounded-lg border border-border bg-surface px-3 text-sm text-ink focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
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

        {/* Actions */}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={onClose}>
            취소
          </Button>
          <Button
            variant="coral"
            size="sm"
            onClick={handleSubmit}
            disabled={submitting || !name.trim()}
          >
            {submitting ? "수정 중…" : "수정"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
