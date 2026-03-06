"use client";

import { useState, useMemo, useCallback, useRef, useEffect } from "react";
import { Check, ChevronDown, ChevronRight, Plus, X, Search, Settings2 } from "lucide-react";
import type {
  CodexCategory,
  CodexEntryLink,
  RelationPreset,
  RelationPresetKey,
} from "@/core/types/codex";
import { cn } from "@/core/utils/cn";
import { Button } from "@/core/ui/button";
import { CategoryIcon, getCategoryLabel } from "@/features/codex/ui/components/category-icon";
import { PresetMetaFields } from "@/features/codex/ui/components/preset-meta-fields";
import { CATEGORY_GROUPS } from "@/features/codex/ui/codex-constants";

type InlineCreateEntry = { id: string; name: string; category: CodexCategory };

interface EntryLinkFormProps {
  mode: "create" | "edit";
  currentEntryId?: string;
  currentEntryCategory?: CodexCategory;
  presets: RelationPreset[];
  availableEntries: Array<InlineCreateEntry>;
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
  /** @deprecated Use inlineCreate instead to avoid modal nesting */
  onQuickCreate?: (options?: { initialCategory?: CodexCategory; allowedCategories?: CodexCategory[] }) => void;
  /** Inline quick-create: creates an entry without opening a modal. Returns the created entry or null on failure. */
  inlineCreate?: (input: { name: string; category: CodexCategory }) => Promise<InlineCreateEntry | null>;
  /** Categories allowed for inline creation */
  inlineCreateCategories?: CodexCategory[];
  /** When true, skips the outer border/padding wrapper (for use inside a modal) */
  bare?: boolean;
}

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
  inlineCreate,
  inlineCreateCategories,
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

  const [selectedPresetKey, setSelectedPresetKey] = useState<RelationPresetKey | "">(
    (resolvedInitialPresetKey ?? "") as RelationPresetKey | "",
  );
  const [targetEntryId, setTargetEntryId] = useState(initialToEntryId);
  const [entrySearch, setEntrySearch] = useState("");
  const [showDropdown, setShowDropdown] = useState(!initialToEntryId);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLDivElement>(null);

  // Inline create state
  const [showInlineCreate, setShowInlineCreate] = useState(false);
  const [inlineCreateName, setInlineCreateName] = useState("");
  const [inlineCreateCategory, setInlineCreateCategory] = useState<CodexCategory>(currentEntryCategory);
  const [inlineCreating, setInlineCreating] = useState(false);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const inlineNameRef = useRef<HTMLInputElement>(null);
  const categoryPickerListRef = useRef<HTMLDivElement>(null);

  // Detail section accordion (create mode)
  const [showDetails, setShowDetails] = useState(false);
  const detailsRef = useRef<HTMLDivElement>(null);

  // Centralized inline create dismissal — single source of truth for cleanup
  const dismissInlineCreate = useCallback(() => {
    setShowInlineCreate(false);
    setInlineCreateName("");
    setInlineCreateCategory(currentEntryCategory);
    setShowCategoryPicker(false);
    setShowDropdown(true);
  }, [currentEntryCategory]);

  // Track whether component has mounted to avoid duplicate scroll on initial render
  const mountedRef = useRef(false);

  // Scroll into view and focus search on mount (create mode)
  useEffect(() => {
    if (mode !== "create") return;
    if (typeof formRef.current?.scrollIntoView === "function") {
      formRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
    if (!initialToEntryId) {
      setTimeout(() => searchInputRef.current?.focus(), 300);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- mount only

  // Focus inline create name input when shown, scroll form back into view when dismissed.
  // Skip the initial run to avoid double-scrolling with the mount effect above.
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    if (showInlineCreate) {
      setTimeout(() => inlineNameRef.current?.focus(), 50);
    } else if (formRef.current && typeof formRef.current.scrollIntoView === "function") {
      formRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [showInlineCreate]);

  // Close entry dropdown on outside click — scoped to formRef to avoid interfering with sibling elements
  useEffect(() => {
    if (!showDropdown) return;
    function handleClick(e: MouseEvent) {
      if (formRef.current && !formRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [showDropdown]);

  // Scroll details into view when opened
  useEffect(() => {
    if (showDetails && detailsRef.current && typeof detailsRef.current.scrollIntoView === "function") {
      detailsRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [showDetails]);

  // Scroll category picker into view when opened
  useEffect(() => {
    if (showCategoryPicker && categoryPickerListRef.current && typeof categoryPickerListRef.current.scrollIntoView === "function") {
      categoryPickerListRef.current.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [showCategoryPicker]);

  const selectedTarget = useMemo(
    () => availableEntries.find((e) => e.id === targetEntryId),
    [availableEntries, targetEntryId],
  );

  const filteredEntries = useMemo(() => {
    const query = entrySearch.trim().toLowerCase();
    const base = availableEntries.filter((e) => e.id !== currentEntryId);
    if (!query) return base.slice(0, 20);
    return base
      .filter((e) => e.name.toLowerCase().includes(query))
      .slice(0, 20);
  }, [availableEntries, currentEntryId, entrySearch]);

  const allowedPresets = useMemo(() => {
    if (!selectedTarget) return [];
    return presets.filter(
      (preset) =>
        preset.fromCategories.includes(currentEntryCategory) &&
        preset.toCategories.includes(selectedTarget.category),
    );
  }, [presets, currentEntryCategory, selectedTarget]);

  const quickCreateAllowedCategories = useMemo(() => {
    if (inlineCreateCategories && inlineCreateCategories.length > 0) {
      return inlineCreateCategories;
    }
    const allowed = new Set<CodexCategory>();
    for (const preset of presets) {
      if (!preset.fromCategories.includes(currentEntryCategory)) continue;
      for (const category of preset.toCategories) {
        allowed.add(category);
      }
    }
    return Array.from(allowed);
  }, [presets, currentEntryCategory, inlineCreateCategories]);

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
    setShowDropdown(false);
    setProperties({});
    setShowDetails(false);
    const targetEntry = availableEntries.find((entry) => entry.id === entryId);
    if (!targetEntry) {
      setSelectedPresetKey("");
      return;
    }

    const nextAllowedPresets = presets.filter(
      (preset) =>
        preset.fromCategories.includes(currentEntryCategory) &&
        preset.toCategories.includes(targetEntry.category),
    );

    if (nextAllowedPresets.length === 1) {
      setSelectedPresetKey(nextAllowedPresets[0].key);
    } else {
      setSelectedPresetKey("");
    }
  }, [availableEntries, currentEntryCategory, presets]);

  const handlePresetSelect = useCallback(
    (presetKey: RelationPresetKey) => {
      setSelectedPresetKey(presetKey);
      setProperties({});
    },
    [],
  );

  const clearTarget = useCallback(() => {
    setTargetEntryId("");
    setSelectedPresetKey("");
    setProperties({});
    setShowDetails(false);
    setShowDropdown(true);
    setTimeout(() => searchInputRef.current?.focus(), 0);
  }, []);

  const handleInlineCreate = useCallback(async () => {
    if (!inlineCreate || !inlineCreateName.trim() || inlineCreating) return;
    setInlineCreating(true);
    try {
      const created = await inlineCreate({
        name: inlineCreateName.trim(),
        category: inlineCreateCategory,
      });
      if (created) {
        setShowInlineCreate(false);
        setInlineCreateName("");
        setShowCategoryPicker(false);
        handleTargetSelect(created.id);
      }
    } finally {
      setInlineCreating(false);
    }
  }, [inlineCreate, inlineCreateName, inlineCreateCategory, inlineCreating, handleTargetSelect]);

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

  const canQuickCreate = inlineCreate || onQuickCreate;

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

  // -- Render: Create mode (inline) ----------------------------------------
  const hasDetails = selectedPreset && selectedPreset.propertyFields.length > 0;

  return (
    <div ref={formRef} className={bare ? "" : "mt-3 rounded-lg border border-border bg-surface p-4"}>
      <div className="space-y-3">
        {/* Row 1: Target + Preset inline — hidden during inline create */}
        {!showInlineCreate && <div className="flex gap-2">
          {/* Target entry selector */}
          <div className="min-w-0 flex-1">
            {selectedTarget ? (
              <div className="flex h-9 items-center gap-2 rounded-md border border-border bg-bg-alt px-3 text-sm">
                <CategoryIcon category={selectedTarget.category} size={14} />
                <span className="truncate font-medium text-ink">{selectedTarget.name}</span>
                <button
                  type="button"
                  onClick={clearTarget}
                  className="ml-auto shrink-0 rounded text-ink-muted transition-colors hover:text-ink"
                >
                  <X size={12} />
                </button>
              </div>
            ) : (
              <div className="relative">
                <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={entrySearch}
                  onChange={(e) => setEntrySearch(e.target.value)}
                  onFocus={() => setShowDropdown(true)}
                  placeholder="대상 항목 검색..."
                  className="h-9 w-full rounded-md border border-border bg-surface pl-8 pr-3 text-sm text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
                />
              </div>
            )}
          </div>

          {/* Preset selector */}
          <select
            value={selectedPresetKey}
            onChange={(e) => handlePresetSelect(e.target.value as RelationPresetKey)}
            disabled={!selectedTarget}
            className={cn(
              "h-9 w-36 shrink-0 rounded-md border border-border bg-surface px-2 text-sm text-ink",
              "focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20",
              !selectedTarget && "cursor-not-allowed opacity-40",
            )}
          >
            <option value="">관계 유형</option>
            {allowedPresets.map((preset) => (
              <option key={preset.key} value={preset.key}>
                {preset.label}
              </option>
            ))}
          </select>
        </div>}

        {/* Entry list (inline, scrollable) — hide entirely when empty and no search */}
        {showDropdown && !selectedTarget && !showInlineCreate && (filteredEntries.length > 0 || entrySearch.trim()) && (
          <div className="max-h-44 overflow-y-auto rounded-lg border border-border bg-surface">
            {filteredEntries.length > 0 ? (
              filteredEntries.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => handleTargetSelect(entry.id)}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-bg-alt"
                >
                  <CategoryIcon category={entry.category} size={12} />
                  <span className="text-ink">{entry.name}</span>
                </button>
              ))
            ) : (
              <div className="px-3 py-3 text-center text-xs text-ink-muted">
                일치하는 항목이 없습니다
              </div>
            )}
          </div>
        )}

        {/* Quick create button — always visible when no target selected */}
        {canQuickCreate && !selectedTarget && !showInlineCreate && (
          <button
            type="button"
            onClick={() => {
              if (inlineCreate) {
                setShowDropdown(false);
                setShowInlineCreate(true);
              } else if (onQuickCreate) {
                onQuickCreate({ allowedCategories: quickCreateAllowedCategories });
              }
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-coral/40 px-3 py-2 text-xs font-medium text-coral transition-colors hover:border-coral hover:bg-coral-light/30"
          >
            <Plus size={14} />
            새로 만들기
          </button>
        )}

        {/* Inline create mini-form — visually distinct block */}
        {showInlineCreate && (
          <div className="space-y-2 rounded-lg border border-dashed border-coral/40 bg-coral-light/10 p-3">
            <p className="text-[11px] font-medium text-coral">새 항목 만들기</p>
            <div className="flex items-center gap-2">
              {/* Category toggle button */}
              <button
                type="button"
                onClick={() => setShowCategoryPicker((prev) => !prev)}
                className="flex h-9 shrink-0 items-center gap-1.5 rounded-md border border-border bg-surface px-3 text-sm text-ink transition-colors hover:bg-bg-alt"
              >
                <CategoryIcon category={inlineCreateCategory} size={16} />
                <span>{getCategoryLabel(inlineCreateCategory)}</span>
                <ChevronDown size={12} className={cn("text-ink-muted transition-transform", showCategoryPicker && "rotate-180")} />
              </button>
              <div className="relative min-w-0 flex-1">
                <input
                  ref={inlineNameRef}
                  type="text"
                  value={inlineCreateName}
                  onChange={(e) => setInlineCreateName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleInlineCreate();
                    }
                    if (e.key === "Escape") {
                      dismissInlineCreate();
                    }
                  }}
                  placeholder="새 항목 이름..."
                  className="h-9 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
                />
              </div>
            </div>

            {/* Grouped category picker — inline, scrollable */}
            {showCategoryPicker && (
              <div ref={categoryPickerListRef} className="max-h-56 overflow-y-auto rounded-lg border border-border bg-surface py-1">
                {CATEGORY_GROUPS.map((group) => {
                  const groupCats = group.categories.filter((cat) =>
                    quickCreateAllowedCategories.includes(cat),
                  );
                  if (groupCats.length === 0) return null;
                  return (
                    <div key={group.label}>
                      <div className="px-3 pb-1 pt-2.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                        {group.label}
                      </div>
                      {groupCats.map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setInlineCreateCategory(cat);
                            setShowCategoryPicker(false);
                          }}
                          className={cn(
                            "flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm transition-colors",
                            cat === inlineCreateCategory
                              ? "bg-coral-light/40 text-coral"
                              : "text-ink hover:bg-bg-alt",
                          )}
                        >
                          <CategoryIcon category={cat} size={16} />
                          <span>{getCategoryLabel(cat)}</span>
                        </button>
                      ))}
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={dismissInlineCreate}
                className="rounded px-2 py-1 text-xs text-ink-muted transition-colors hover:text-ink"
              >
                취소
              </button>
              <Button
                variant="coral"
                size="sm"
                onClick={() => void handleInlineCreate()}
                disabled={!inlineCreateName.trim() || inlineCreating}
              >
                {inlineCreating ? "생성 중..." : "생성"}
              </Button>
            </div>
          </div>
        )}

        {/* Detail fields — collapsed behind accordion toggle, visible once target is selected */}
        {selectedTarget && (
          <>
            <button
              type="button"
              onClick={() => setShowDetails((prev) => !prev)}
              className="flex w-full items-center gap-1.5 text-xs text-ink-muted transition-colors hover:text-ink"
            >
              <Settings2 size={12} />
              <span>세부 설정</span>
              <ChevronDown
                size={12}
                className={cn(
                  "ml-auto transition-transform",
                  showDetails && "rotate-180",
                )}
              />
            </button>
            {showDetails && (
              <div ref={detailsRef} className="space-y-3 rounded-lg bg-bg-alt/50 p-3">
                {hasDetails && (
                  <PresetMetaFields
                    schema={selectedPreset.propertyFields}
                    values={properties}
                    onChange={setProperties}
                  />
                )}

                <div className="flex gap-2">
                  <div className="flex-1">
                    <label className="mb-1 block text-xs font-medium text-ink-muted">
                      시작 회차
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={startEpisode}
                      onChange={(e) => setStartEpisode(e.target.value)}
                      placeholder="선택"
                      className="h-8 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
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
                      onChange={(e) => setEndEpisode(e.target.value)}
                      placeholder="선택"
                      className="h-8 w-full rounded-md border border-border bg-surface px-3 text-sm text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-ink-muted">
                    메모
                  </label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    rows={2}
                    placeholder="관계에 대한 추가 설명..."
                    className="w-full resize-none rounded-md border border-border bg-surface px-3 py-1.5 text-sm text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none focus:ring-2 focus:ring-coral/20"
                  />
                </div>
              </div>
            )}
          </>
        )}

        {/* Actions — hidden while inline create is active to avoid dual-cancel confusion */}
        {!showInlineCreate && (
          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={onCancel}>
              취소
            </Button>
            <Button variant="coral" size="sm" onClick={handleSubmit} disabled={!canSubmitCreate}>
              <Check size={14} />
              추가
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

// -- Subcomponents (edit mode only) ----------------------------------------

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
        취소
      </Button>
      <Button variant="coral" size="sm" onClick={onSubmit} disabled={!canSubmit}>
        <Check size={14} />
        {submitLabel}
      </Button>
    </div>
  );
}
