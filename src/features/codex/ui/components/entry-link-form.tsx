"use client";

import { useState, useMemo, useCallback } from "react";
import { Check, ChevronRight, Plus, X } from "lucide-react";
import { codexCategorySchema } from "@/core/types/codex";
import type {
  CodexCategory,
  CodexEntryLink,
  RelationshipPreset,
} from "@/core/types/codex";
import { cn } from "@/core/utils/cn";
import { Button } from "@/core/ui/button";
import { CategoryIcon } from "@/features/codex/ui/components/category-icon";
import { PresetMetaFields } from "@/features/codex/ui/components/preset-meta-fields";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface EntryLinkFormProps {
  mode: "create" | "edit";
  currentEntryCategory?: CodexCategory;
  presets: RelationshipPreset[];
  availableEntries: Array<{
    id: string;
    name: string;
    category: CodexCategory;
  }>;
  initialData?: Partial<CodexEntryLink & { preset: RelationshipPreset }>;
  onSubmit: (formData: {
    presetId: string;
    toEntryId: string;
    meta: Record<string, unknown>;
    note?: string;
    startEpisode?: number;
    endEpisode?: number;
  }) => void;
  onCancel: () => void;
  onQuickCreate?: (targetCategory: CodexCategory) => void;
  /** When true, skips the outer border/padding wrapper (for use inside a modal) */
  bare?: boolean;
}

type CreateStep = 1 | 2 | 3 | 4;

const STEP_LABELS: Record<CreateStep, string> = {
  1: "프리셋 선택",
  2: "대상 항목",
  3: "상세 정보",
  4: "회차 & 메모",
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function EntryLinkForm({
  mode,
  currentEntryCategory = "character",
  presets,
  availableEntries,
  initialData,
  onSubmit,
  onCancel,
  onQuickCreate,
  bare = false,
}: EntryLinkFormProps) {
  // -- Shared state --------------------------------------------------------
  const [meta, setMeta] = useState<Record<string, unknown>>(
    initialData?.meta ?? {},
  );
  const [note, setNote] = useState(initialData?.note ?? "");
  const [startEpisode, setStartEpisode] = useState(
    initialData?.startEpisode?.toString() ?? "",
  );
  const [endEpisode, setEndEpisode] = useState(
    initialData?.endEpisode?.toString() ?? "",
  );

  // -- Create-mode state ---------------------------------------------------
  const [step, setStep] = useState<CreateStep>(1);
  const [selectedPresetId, setSelectedPresetId] = useState(
    initialData?.presetId ?? "",
  );
  const [targetEntryId, setTargetEntryId] = useState(
    initialData?.toEntryId ?? "",
  );
  const [entrySearch, setEntrySearch] = useState("");

  // -- Derived values ------------------------------------------------------
  const filteredPresets = useMemo(
    () =>
      presets.filter(
        (p) =>
          p.isActive &&
          (p.sourceCategory === currentEntryCategory ||
            p.sourceCategory === "*"),
      ),
    [presets, currentEntryCategory],
  );

  const selectedPreset = useMemo(
    () => presets.find((p) => p.id === selectedPresetId),
    [presets, selectedPresetId],
  );

  const editPreset = initialData?.preset;

  const targetCategory = selectedPreset?.targetCategory;
  const quickCreateCategory = useMemo(() => {
    if (!targetCategory || targetCategory === "*") return null;
    const parsed = codexCategorySchema.safeParse(targetCategory);
    if (!parsed.success) return null;
    return parsed.data;
  }, [targetCategory]);

  const filteredEntries = useMemo(() => {
    if (!targetCategory) return [];
    const categoryMatched =
      targetCategory === "*"
        ? availableEntries
        : availableEntries.filter((e) => e.category === targetCategory);

    const query = entrySearch.trim().toLowerCase();
    if (!query) return categoryMatched.slice(0, 20);
    return categoryMatched
      .filter((e) => e.name.toLowerCase().includes(query))
      .slice(0, 20);
  }, [availableEntries, targetCategory, entrySearch]);

  const selectedTarget = availableEntries.find((e) => e.id === targetEntryId);

  // -- Validation ----------------------------------------------------------
  const canSubmitCreate =
    selectedPresetId !== "" && targetEntryId !== "";

  const canSubmitEdit = true;

  // -- Handlers ------------------------------------------------------------
  const handlePresetSelect = useCallback(
    (presetId: string) => {
      setSelectedPresetId(presetId);
      // Reset downstream selections when preset changes
      setTargetEntryId("");
      setEntrySearch("");
      setMeta({});
      setStep(2);
    },
    [],
  );

  const handleTargetSelect = useCallback((entryId: string) => {
    setTargetEntryId(entryId);
    setEntrySearch("");
    setStep(3);
  }, []);

  const handleSubmit = () => {
    const startEp = startEpisode ? parseInt(startEpisode, 10) : undefined;
    const endEp = endEpisode ? parseInt(endEpisode, 10) : undefined;

    if (mode === "create" && !canSubmitCreate) return;

    onSubmit({
      presetId: selectedPresetId || initialData?.presetId || "",
      toEntryId: targetEntryId || initialData?.toEntryId || "",
      meta,
      note: note.trim() || undefined,
      startEpisode: startEp,
      endEpisode: endEp,
    });
  };

  // -- Render: Edit mode ---------------------------------------------------
  if (mode === "edit") {
    return (
      <div className={bare ? "" : "mt-3 rounded-lg border border-border bg-surface p-4"}>
        <div className="space-y-4">
          {/* Pre-filled preset & target (read-only) */}
          {editPreset && (
            <div className="rounded-md bg-bg-alt px-3 py-2 text-sm text-ink-muted">
              <span className="font-medium text-ink">{editPreset.label}</span>
              {selectedTarget && (
                <>
                  <ChevronRight size={12} className="mx-1.5 inline text-ink-muted" />
                  <CategoryIcon category={selectedTarget.category} size={12} />
                  <span className="ml-1 font-medium text-ink">
                    {selectedTarget.name}
                  </span>
                </>
              )}
            </div>
          )}

          {/* Meta fields */}
          {editPreset && editPreset.metaSchema.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-medium text-ink-muted">상세 정보</p>
              <PresetMetaFields
                schema={editPreset.metaSchema}
                values={meta}
                onChange={setMeta}
              />
            </div>
          )}

          {/* Episode range */}
          <EpisodeRangeFields
            startEpisode={startEpisode}
            endEpisode={endEpisode}
            onStartChange={setStartEpisode}
            onEndChange={setEndEpisode}
          />

          {/* Note */}
          <NoteField note={note} onChange={setNote} />

          {/* Actions */}
          <FormActions
            onCancel={onCancel}
            onSubmit={handleSubmit}
            canSubmit={canSubmitEdit}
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
        {/* Step indicator */}
        <StepIndicator currentStep={step} />

        {/* Step 1: Preset selection */}
        <div>
          <label className="mb-1.5 block text-xs font-medium text-ink-muted">
            {STEP_LABELS[1]}
          </label>
          <select
            value={selectedPresetId}
            onChange={(e) => handlePresetSelect(e.target.value)}
            className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
          >
            <option value="">관계 유형 선택...</option>
            {filteredPresets.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
          </select>
        </div>

        {/* Step 2: Target entry search/select */}
        {step >= 2 && selectedPreset && (
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink-muted">
              {STEP_LABELS[2]}
              {targetCategory && targetCategory !== "*" && (
                <span className="ml-1 font-normal text-ink-muted">
                  ({targetCategory})
                </span>
              )}
            </label>

            {selectedTarget ? (
              <div className="flex items-center gap-2 rounded-md bg-bg-alt px-3 py-2 text-sm">
                <CategoryIcon
                  category={selectedTarget.category}
                  size={14}
                />
                <span className="font-medium text-ink">
                  {selectedTarget.name}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setTargetEntryId("");
                    setStep(2);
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

                {/* Filtered results */}
                {filteredEntries.length > 0 && (
                  <div className="mt-1.5 max-h-40 overflow-y-auto rounded-md border border-border bg-surface">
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

                {entrySearch.trim().length > 0 &&
                  filteredEntries.length === 0 && (
                    <div className="mt-1.5 rounded-md border border-border bg-surface px-3 py-3 text-center text-xs text-ink-muted">
                      일치하는 항목이 없습니다.
                    </div>
                  )}

                {/* Quick-create button */}
                {onQuickCreate &&
                  quickCreateCategory && (
                    <button
                      type="button"
                      onClick={() => onQuickCreate(quickCreateCategory)}
                      className="mt-1.5 flex w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-border px-3 py-2 text-xs text-ink-muted transition-colors duration-150 hover:border-coral hover:text-coral focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50"
                    >
                      <Plus size={12} />
                      새로 만들기
                    </button>
                  )}
              </div>
            )}
          </div>
        )}

        {/* Step 3: Meta fields */}
        {step >= 3 &&
          selectedPreset &&
          selectedPreset.metaSchema.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-medium text-ink-muted">
                {STEP_LABELS[3]}
              </p>
              <PresetMetaFields
                schema={selectedPreset.metaSchema}
                values={meta}
                onChange={(newValues) => {
                  setMeta(newValues);
                  if (step === 3) setStep(4);
                }}
              />
            </div>
          )}

        {/* Step 4 (or 3 when no meta fields): Episode range & note */}
        {step >= 3 && selectedPreset && (
          <div className="space-y-4">
            <EpisodeRangeFields
              startEpisode={startEpisode}
              endEpisode={endEpisode}
              onStartChange={setStartEpisode}
              onEndChange={setEndEpisode}
            />
            <NoteField note={note} onChange={setNote} />
          </div>
        )}

        {/* Actions */}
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

// ---------------------------------------------------------------------------
// Sub-components (internal)
// ---------------------------------------------------------------------------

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

function NoteField({
  note,
  onChange,
}: {
  note: string;
  onChange: (val: string) => void;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-ink-muted">
        메모 (선택)
      </label>
      <textarea
        value={note}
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
      <Button
        variant="coral"
        size="sm"
        onClick={onSubmit}
        disabled={!canSubmit}
      >
        <Check size={14} />
        {submitLabel}
      </Button>
    </div>
  );
}
