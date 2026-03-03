"use client";

import { useState, useMemo, useCallback } from "react";
import { Check, ChevronRight, Plus, X } from "lucide-react";
import type {
  CodexCategory,
  CodexEntryLink,
  RelationPreset,
  RelationPresetKey,
} from "@/core/types/codex";
import { cn } from "@/core/utils/cn";
import { Button } from "@/core/ui/button";
import { CategoryIcon } from "@/features/codex/ui/components/category-icon";
import { PresetMetaFields } from "@/features/codex/ui/components/preset-meta-fields";

interface EntryLinkFormProps {
  mode: "create" | "edit";
  currentEntryId?: string;
  currentEntryCategory?: CodexCategory;
  presets: RelationPreset[];
  availableEntries: Array<{
    id: string;
    name: string;
    category: CodexCategory;
  }>;
  initialData?: Partial<CodexEntryLink> & { toEntryId?: string };
  preselectedToEntryId?: string | null;
  onSubmit: (formData: {
    presetKey: RelationPresetKey;
    toEntryId: string;
    properties: Record<string, unknown>;
    description?: string;
    startEpisode?: number;
    endEpisode?: number;
  }) => void;
  onCancel: () => void;
  onQuickCreate?: (options?: { initialCategory?: CodexCategory; allowedCategories?: CodexCategory[] }) => void;
  /** When true, skips the outer border/padding wrapper (for use inside a modal) */
  bare?: boolean;
}

type CreateStep = 1 | 2 | 3 | 4;

const STEP_LABELS: Record<CreateStep, string> = {
  1: "대상 항목",
  2: "관계 유형",
  3: "상세 정보",
  4: "회차 & 메모",
};

export function EntryLinkForm({
  mode,
  currentEntryId,
  currentEntryCategory = "character",
  presets,
  availableEntries,
  initialData,
  preselectedToEntryId,
  onSubmit,
  onCancel,
  onQuickCreate,
  bare = false,
}: EntryLinkFormProps) {
  const [properties, setProperties] = useState<Record<string, unknown>>(
    initialData?.properties ?? {},
  );
  const [description, setDescription] = useState(initialData?.description ?? "");
  const [startEpisode, setStartEpisode] = useState(
    initialData?.startEpisode?.toString() ?? "",
  );
  const [endEpisode, setEndEpisode] = useState(
    initialData?.endEpisode?.toString() ?? "",
  );

  const initialToEntryId =
    initialData?.toEntryId ?? (mode === "create" ? preselectedToEntryId ?? "" : "");
  const initialTargetEntry = initialToEntryId
    ? availableEntries.find((entry) => entry.id === initialToEntryId)
    : undefined;
  const initialAllowedPresets = initialTargetEntry
    ? presets.filter(
        (preset) =>
          preset.fromCategories.includes(currentEntryCategory) &&
          preset.toCategories.includes(initialTargetEntry.category),
      )
    : [];
  const initialAutoPreset =
    mode === "create" && !initialData?.presetKey && initialAllowedPresets.length === 1
      ? initialAllowedPresets[0]
      : undefined;
  const resolvedInitialPresetKey = (initialData?.presetKey ?? initialAutoPreset?.key) as
    | RelationPresetKey
    | undefined;
  const [step, setStep] = useState<CreateStep>(() => {
    if (mode !== "create") return 4;
    if (!initialToEntryId) return 1;
    if (!resolvedInitialPresetKey) return 2;
    const preset = presets.find((p) => p.key === resolvedInitialPresetKey);
    return preset && preset.propertyFields.length > 0 ? 3 : 4;
  });
  const [selectedPresetKey, setSelectedPresetKey] = useState<RelationPresetKey | "">(
    (resolvedInitialPresetKey ?? "") as RelationPresetKey | "",
  );
  const [targetEntryId, setTargetEntryId] = useState(initialToEntryId);
  const [entrySearch, setEntrySearch] = useState("");

  const selectedTarget = useMemo(
    () => availableEntries.find((e) => e.id === targetEntryId),
    [availableEntries, targetEntryId],
  );

  const filteredEntries = useMemo(() => {
    const query = entrySearch.trim().toLowerCase();
    if (!query) return availableEntries.slice(0, 20);
    return availableEntries
      .filter((e) => e.name.toLowerCase().includes(query))
      .slice(0, 20);
  }, [availableEntries, entrySearch]);

  const allowedPresets = useMemo(() => {
    if (!selectedTarget) return [];
    return presets.filter(
      (preset) =>
        preset.fromCategories.includes(currentEntryCategory) &&
        preset.toCategories.includes(selectedTarget.category),
    );
  }, [presets, currentEntryCategory, selectedTarget]);

  const quickCreateAllowedCategories = useMemo(() => {
    const allowed = new Set<CodexCategory>();
    for (const preset of presets) {
      if (!preset.fromCategories.includes(currentEntryCategory)) continue;
      for (const category of preset.toCategories) {
        allowed.add(category);
      }
    }
    return Array.from(allowed);
  }, [presets, currentEntryCategory]);

  const selectedPreset = useMemo(
    () =>
      selectedPresetKey
        ? presets.find((p) => p.key === selectedPresetKey)
        : undefined,
    [presets, selectedPresetKey],
  );

  const canSubmitCreate =
    mode === "create" &&
    targetEntryId !== "" &&
    selectedPresetKey !== "";

  const handleTargetSelect = useCallback((entryId: string) => {
    setTargetEntryId(entryId);
    setEntrySearch("");
    setProperties({});
    const targetEntry = availableEntries.find((entry) => entry.id === entryId);
    if (!targetEntry) {
      setSelectedPresetKey("");
      setStep(2);
      return;
    }

    const nextAllowedPresets = presets.filter(
      (preset) =>
        preset.fromCategories.includes(currentEntryCategory) &&
        preset.toCategories.includes(targetEntry.category),
    );

    if (nextAllowedPresets.length === 1) {
      const onlyPreset = nextAllowedPresets[0];
      setSelectedPresetKey(onlyPreset.key);
      setStep(onlyPreset.propertyFields.length > 0 ? 3 : 4);
    } else {
      setSelectedPresetKey("");
      setStep(2);
    }
  }, [availableEntries, currentEntryCategory, presets]);

  const handlePresetSelect = useCallback(
    (presetKey: RelationPresetKey) => {
      setSelectedPresetKey(presetKey);
      setProperties({});

      const preset = presets.find((p) => p.key === presetKey);
      if (!preset) {
        setStep(3);
        return;
      }
      setStep(preset.propertyFields.length > 0 ? 3 : 4);
    },
    [presets],
  );

  const handleSubmit = () => {
    if (!targetEntryId) return;

    const startEp = startEpisode ? parseInt(startEpisode, 10) : undefined;
    const endEp = endEpisode ? parseInt(endEpisode, 10) : undefined;

    const presetKey = selectedPresetKey || (initialData?.presetKey as RelationPresetKey | undefined);
    if (!presetKey) return;

    onSubmit({
      presetKey,
      toEntryId: targetEntryId,
      properties,
      description: description.trim() || undefined,
      startEpisode: startEp,
      endEpisode: endEp,
    });
  };

  // -- Render: Edit mode ---------------------------------------------------
  if (mode === "edit") {
    const isOutgoing = initialData?.fromEntryId && currentEntryId
      ? initialData.fromEntryId === currentEntryId
      : true;
    const displayPresetLabel = selectedPreset
      ? (isOutgoing ? selectedPreset.label : selectedPreset.reverseLabel)
      : (initialData?.presetKey ? String(initialData.presetKey) : "관계");

    return (
      <div className={bare ? "" : "mt-3 rounded-lg border border-border bg-surface p-4"}>
        <div className="space-y-4">
          <div className="rounded-md bg-bg-alt px-3 py-2 text-sm text-ink-muted">
            <span className="font-medium text-ink">{displayPresetLabel}</span>
            {selectedTarget && (
              <>
                <ChevronRight size={12} className="mx-1.5 inline text-ink-muted" />
                <CategoryIcon category={selectedTarget.category} size={12} />
                <span className="ml-1 font-medium text-ink">{selectedTarget.name}</span>
              </>
            )}
          </div>

          {selectedPreset && selectedPreset.propertyFields.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-medium text-ink-muted">상세 정보</p>
              <PresetMetaFields
                schema={selectedPreset.propertyFields}
                values={properties}
                onChange={setProperties}
              />
            </div>
          )}

          <EpisodeRangeFields
            startEpisode={startEpisode}
            endEpisode={endEpisode}
            onStartChange={setStartEpisode}
            onEndChange={setEndEpisode}
          />

          <DescriptionField description={description} onChange={setDescription} />

          <FormActions
            onCancel={onCancel}
            onSubmit={handleSubmit}
            canSubmit
            submitLabel="저장"
          />
        </div>
      </div>
    );
  }

  // -- Render: Create mode -------------------------------------------------
  return (
    <div className={bare ? "" : "mt-3 rounded-lg border border-border bg-surface p-4"}>
      <div className="space-y-4">
        <StepIndicator currentStep={step} />

        {/* Step 1: Target entry */}
        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-muted">
            {STEP_LABELS[1]}
          </label>

          {selectedTarget ? (
            <div className="flex items-center gap-2 rounded-md bg-bg-alt px-3 py-2 text-sm">
              <CategoryIcon category={selectedTarget.category} size={14} />
              <span className="font-medium text-ink">{selectedTarget.name}</span>
              <button
                type="button"
                onClick={() => {
                  setTargetEntryId("");
                  setSelectedPresetKey("");
                  setProperties({});
                  setStep(1);
                }}
                className="ml-auto rounded text-ink-muted transition-colors duration-150 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50"
              >
                <X size={12} />
              </button>
            </div>
          ) : (
            <div>
              <input
                type="text"
                value={entrySearch}
                onChange={(e) => setEntrySearch(e.target.value)}
                placeholder="항목 이름 검색..."
                className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
              />

              {filteredEntries.length > 0 && (
                <div className="mt-1.5 max-h-44 overflow-y-auto rounded-md border border-border bg-surface">
                  {filteredEntries.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => handleTargetSelect(entry.id)}
                      className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors duration-150 hover:bg-bg-alt focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50 focus-visible:ring-inset"
                    >
                      <CategoryIcon category={entry.category} size={12} />
                      <span className="text-ink">{entry.name}</span>
                    </button>
                  ))}
                </div>
              )}

              {entrySearch.trim().length > 0 && filteredEntries.length === 0 && (
                <div className="mt-1.5 rounded-md border border-border bg-surface px-3 py-3 text-center text-xs text-ink-muted">
                  일치하는 항목이 없습니다.
                </div>
              )}

              {onQuickCreate && entrySearch.trim().length > 0 && filteredEntries.length === 0 && (
                <button
                  type="button"
                  onClick={() => onQuickCreate({ allowedCategories: quickCreateAllowedCategories })}
                  className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-border px-3 py-2 text-xs text-ink-muted transition-colors duration-150 hover:border-coral hover:text-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50"
                >
                  <Plus size={12} />
                  새로 만들기
                </button>
              )}
            </div>
          )}
        </div>

        {/* Step 2: Preset selection */}
        {step >= 2 && selectedTarget && (
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-muted">
              {STEP_LABELS[2]}
            </label>

            {allowedPresets.length === 0 ? (
              <div className="rounded-md border border-border bg-bg-alt px-3 py-2 text-xs text-ink-muted">
                선택된 대상과 연결 가능한 관계 유형이 없습니다.
              </div>
            ) : (
              <select
                value={selectedPresetKey}
                onChange={(e) => handlePresetSelect(e.target.value as RelationPresetKey)}
                className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
              >
                <option value="">관계 유형 선택...</option>
                {allowedPresets.map((preset) => (
                  <option key={preset.key} value={preset.key}>
                    {preset.label}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}

        {/* Step 3: Property fields */}
        {step >= 3 && selectedPreset && selectedPreset.propertyFields.length > 0 && (
          <div>
            <p className="mb-1.5 text-xs font-medium text-ink-muted">
              {STEP_LABELS[3]}
            </p>
            <PresetMetaFields
              schema={selectedPreset.propertyFields}
              values={properties}
              onChange={(newValues) => {
                setProperties(newValues);
                if (step === 3) setStep(4);
              }}
            />
          </div>
        )}

        {/* Step 4: Episode range & description */}
        {step >= 4 && selectedPresetKey && (
          <div className="space-y-4">
            <EpisodeRangeFields
              startEpisode={startEpisode}
              endEpisode={endEpisode}
              onStartChange={setStartEpisode}
              onEndChange={setEndEpisode}
            />
            <DescriptionField description={description} onChange={setDescription} />
          </div>
        )}

        <FormActions
          onCancel={onCancel}
          onSubmit={handleSubmit}
          canSubmit={canSubmitCreate}
          submitLabel="추가"
        />
      </div>
    </div>
  );
}

function StepIndicator({ currentStep }: { currentStep: CreateStep }) {
  const steps: CreateStep[] = [1, 2, 3, 4];

  return (
    <div className="flex items-center gap-1">
      {steps.map((s) => (
        <div
          key={s}
          className={cn(
            "h-1 flex-1 rounded-full transition-colors duration-200",
            s <= currentStep ? "bg-coral" : "bg-border",
          )}
        />
      ))}
    </div>
  );
}

function EpisodeRangeFields({
  startEpisode,
  endEpisode,
  onStartChange,
  onEndChange,
}: {
  startEpisode: string;
  endEpisode: string;
  onStartChange: (val: string) => void;
  onEndChange: (val: string) => void;
}) {
  return (
    <div className="flex gap-2">
      <div className="flex-1">
        <label className="mb-1 block text-xs font-medium text-ink-muted">
          시작 회차
        </label>
        <input
          type="number"
          min={1}
          value={startEpisode}
          onChange={(e) => onStartChange(e.target.value)}
          placeholder="선택"
          className="w-full rounded-md border border-border bg-surface px-3 py-1.5 text-sm text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
        />
      </div>
      <div className="flex-1">
        <label className="mb-1 block text-xs font-medium text-ink-muted">
          종료 회차
        </label>
        <input
          type="number"
          min={1}
          value={endEpisode}
          onChange={(e) => onEndChange(e.target.value)}
          placeholder="선택"
          className="w-full rounded-md border border-border bg-surface px-3 py-1.5 text-sm text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
        />
      </div>
    </div>
  );
}

function DescriptionField({
  description,
  onChange,
}: {
  description: string;
  onChange: (val: string) => void;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-ink-muted">
        메모 (선택)
      </label>
      <textarea
        value={description}
        onChange={(e) => onChange(e.target.value)}
        rows={2}
        placeholder="관계에 대한 추가 설명..."
        className="w-full resize-none rounded-md border border-border bg-surface px-3 py-1.5 text-sm text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
      />
    </div>
  );
}

function FormActions({
  onCancel,
  onSubmit,
  canSubmit,
  submitLabel,
}: {
  onCancel: () => void;
  onSubmit: () => void;
  canSubmit: boolean;
  submitLabel: string;
}) {
  return (
    <div className="flex justify-end gap-2">
      <Button variant="ghost" size="sm" onClick={onCancel}>
        <X size={14} />
        취소
      </Button>
      <Button variant="coral" size="sm" onClick={onSubmit} disabled={!canSubmit}>
        <Check size={14} />
        {submitLabel}
      </Button>
    </div>
  );
}
