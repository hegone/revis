"use client";

import { useState, useMemo } from "react";
import { Check, X } from "lucide-react";
import type { CodexEntry } from "@/core/types/codex";
import { Button } from "@/core/ui/button";
import { CategoryIcon } from "@/features/codex/ui/components/category-icon";

const EMPTY_ENTRIES: CodexEntry[] = [];

const LINK_TYPE_PRESETS = [
  "주인공", "히로인", "라이벌", "동생", "형/언니",
  "스승", "제자", "동맹", "적대", "소속",
  "스킬", "장비", "관련",
];

interface EntryLinkFormCreateProps {
  mode: "create";
  availableEntries: CodexEntry[];
  initialData?: never;
  onSubmit: (formData: {
    toEntryId: string;
    linkType: string;
    description?: string;
    startEpisode?: number;
    endEpisode?: number;
  }) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}

interface EntryLinkFormEditProps {
  mode: "edit";
  availableEntries?: never;
  initialData: {
    linkType: string;
    description?: string;
    startEpisode?: number;
    endEpisode?: number;
  };
  onSubmit: (formData: {
    linkType?: string;
    description?: string;
    startEpisode?: number | null;
    endEpisode?: number | null;
  }) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}

type EntryLinkFormProps = EntryLinkFormCreateProps | EntryLinkFormEditProps;

export function EntryLinkForm(props: EntryLinkFormProps) {
  const { mode, onSubmit, onCancel, isSubmitting } = props;
  const initialData = mode === "edit" ? props.initialData : undefined;
  const createEntries = mode === "create" ? props.availableEntries : EMPTY_ENTRIES;

  const [targetEntryId, setTargetEntryId] = useState("");
  const [entrySearch, setEntrySearch] = useState("");
  const [linkType, setLinkType] = useState(initialData?.linkType ?? "");
  const [description, setDescription] = useState(initialData?.description ?? "");
  const [startEpisode, setStartEpisode] = useState(
    initialData?.startEpisode?.toString() ?? "",
  );
  const [endEpisode, setEndEpisode] = useState(
    initialData?.endEpisode?.toString() ?? "",
  );

  const filteredEntries = useMemo(() => {
    if (createEntries.length === 0) return [];
    const query = entrySearch.trim().toLowerCase();
    if (!query) return createEntries.slice(0, 10);
    return createEntries
      .filter((e) => e.name.toLowerCase().includes(query))
      .slice(0, 10);
  }, [entrySearch, createEntries]);

  const selectedEntry = createEntries.find((e) => e.id === targetEntryId);

  const canSubmit =
    mode === "create"
      ? targetEntryId !== "" && linkType.trim() !== ""
      : linkType.trim() !== "";

  const handleSubmit = () => {
    if (!canSubmit) return;

    const startEp = startEpisode ? parseInt(startEpisode, 10) : undefined;
    const endEp = endEpisode ? parseInt(endEpisode, 10) : undefined;

    if (mode === "create") {
      onSubmit({
        toEntryId: targetEntryId,
        linkType: linkType.trim(),
        description: description.trim() || undefined,
        startEpisode: startEp,
        endEpisode: endEp,
      });
    } else {
      onSubmit({
        linkType: linkType.trim(),
        description: description.trim() || undefined,
        startEpisode: startEp ?? null,
        endEpisode: endEp ?? null,
      });
    }
  };

  return (
    <div className="mt-3 rounded-lg border border-border bg-surface p-3">
      <div className="space-y-3">
        {/* Target entry selector (create only) */}
        {mode === "create" && (
          <div>
            <label className="mb-1 block text-[11px] font-medium text-ink-muted">
              연결할 항목
            </label>
            {selectedEntry ? (
              <div className="flex items-center gap-2 rounded-md bg-bg-alt px-2 py-1.5 text-sm">
                <CategoryIcon category={selectedEntry.category} size={14} />
                <span className="font-medium text-ink">{selectedEntry.name}</span>
                <button
                  type="button"
                  onClick={() => setTargetEntryId("")}
                  className="ml-auto text-ink-muted hover:text-ink"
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
                  className="w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none"
                />
                {filteredEntries.length > 0 && (
                  <div className="mt-1 max-h-32 overflow-y-auto rounded-md border border-border bg-surface">
                    {filteredEntries.map((e) => (
                      <button
                        key={e.id}
                        type="button"
                        onClick={() => {
                          setTargetEntryId(e.id);
                          setEntrySearch("");
                        }}
                        className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-sm hover:bg-bg-alt"
                      >
                        <CategoryIcon category={e.category} size={12} />
                        <span className="text-ink">{e.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Link type with preset suggestions */}
        <div>
          <label className="mb-1 block text-[11px] font-medium text-ink-muted">
            연결 유형
          </label>
          <input
            type="text"
            value={linkType}
            onChange={(e) => setLinkType(e.target.value)}
            placeholder="예: 라이벌, 소속, 스킬..."
            className="w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none"
          />
          <div className="mt-1.5 flex flex-wrap gap-1">
            {LINK_TYPE_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setLinkType(preset)}
                className="rounded-md bg-bg-alt px-2 py-0.5 text-[10px] text-ink-muted transition-colors hover:bg-coral-light hover:text-coral"
              >
                {preset}
              </button>
            ))}
          </div>
        </div>

        {/* Description */}
        <div>
          <label className="mb-1 block text-[11px] font-medium text-ink-muted">
            설명 (선택)
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={2}
            className="w-full resize-none rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm text-ink placeholder:text-ink-muted focus:border-coral focus:outline-none"
          />
        </div>

        {/* Episode range */}
        <div className="flex gap-2">
          <div className="flex-1">
            <label className="mb-1 block text-[11px] font-medium text-ink-muted">
              시작 회차
            </label>
            <input
              type="number"
              min={1}
              value={startEpisode}
              onChange={(e) => setStartEpisode(e.target.value)}
              className="w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm text-ink focus:border-coral focus:outline-none"
            />
          </div>
          <div className="flex-1">
            <label className="mb-1 block text-[11px] font-medium text-ink-muted">
              종료 회차
            </label>
            <input
              type="number"
              min={1}
              value={endEpisode}
              onChange={(e) => setEndEpisode(e.target.value)}
              className="w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-sm text-ink focus:border-coral focus:outline-none"
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onCancel} disabled={isSubmitting}>
            <X size={14} />
            취소
          </Button>
          <Button
            variant="coral"
            size="sm"
            onClick={handleSubmit}
            disabled={!canSubmit || isSubmitting}
          >
            <Check size={14} />
            {mode === "create" ? "추가" : "저장"}
          </Button>
        </div>
      </div>
    </div>
  );
}
