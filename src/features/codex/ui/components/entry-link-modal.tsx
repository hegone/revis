"use client";

import { useCallback, useMemo } from "react";
import type {
  CodexCategory,
  CodexEntry,
  CodexEntryLinkWithDetails,
  RelationPreset,
  RelationPresetKey,
} from "@/core/types/codex";
import { Modal } from "@/core/ui/modal";
import { EntryLinkForm } from "@/features/codex/ui/components/entry-link-form";

interface EntryLinkModalProps {
  open: boolean;
  onClose: () => void;
  mode: "create" | "edit";
  entry: CodexEntry;
  presets: RelationPreset[];
  availableEntries: Array<{ id: string; name: string; category: CodexCategory }>;
  editingLink?: CodexEntryLinkWithDetails | null;
  preselectedToEntryId?: string | null;
  onSubmitCreate: (formData: {
    toEntryId: string;
    presetKey: RelationPresetKey;
    properties: Record<string, unknown>;
    description?: string;
    startEpisode?: number;
    endEpisode?: number;
  }) => void;
  onSubmitEdit: (formData: {
    presetKey?: RelationPresetKey;
    properties?: Record<string, unknown>;
    description?: string | null;
    startEpisode?: number | null;
    endEpisode?: number | null;
  }) => void;
  onQuickCreate?: (options?: { initialCategory?: CodexCategory; allowedCategories?: CodexCategory[] }) => void;
}

export function EntryLinkModal({
  open,
  onClose,
  mode,
  entry,
  presets,
  availableEntries,
  editingLink,
  preselectedToEntryId,
  onSubmitCreate,
  onSubmitEdit,
  onQuickCreate,
}: EntryLinkModalProps) {
  const formKey =
    mode === "create"
      ? `create:${entry.id}:${preselectedToEntryId ?? "none"}`
      : `edit:${editingLink?.id ?? "missing"}`;
  const availableEntriesWithoutSelf = useMemo(
    () => availableEntries.filter((e) => e.id !== entry.id),
    [availableEntries, entry.id],
  );

  const handleEditSubmit = useCallback(
    (formData: {
      presetKey: RelationPresetKey;
      toEntryId: string;
      properties: Record<string, unknown>;
      description?: string;
      startEpisode?: number;
      endEpisode?: number;
    }) => {
      onSubmitEdit({
        presetKey: formData.presetKey,
        properties: formData.properties,
        description: formData.description ?? null,
        startEpisode: formData.startEpisode ?? null,
        endEpisode: formData.endEpisode ?? null,
      });
    },
    [onSubmitEdit],
  );

  const title = mode === "create" ? "관계 추가" : "관계 편집";

  return (
    <Modal open={open} onClose={onClose} maxWidth="lg" ariaLabel={title}>
      <div className="px-6 pt-6 pb-2">
        <h2 className="text-lg font-bold text-ink">{title}</h2>
      </div>
      <div className="px-6 pb-6">
        {mode === "create" ? (
          <EntryLinkForm
            key={formKey}
            mode="create"
            bare
            currentEntryId={entry.id}
            currentEntryCategory={entry.category}
            presets={presets}
            availableEntries={availableEntriesWithoutSelf}
            preselectedToEntryId={preselectedToEntryId}
            onSubmit={onSubmitCreate}
            onCancel={onClose}
            onQuickCreate={onQuickCreate}
          />
        ) : editingLink ? (
          <EntryLinkForm
            key={formKey}
            mode="edit"
            bare
            currentEntryId={entry.id}
            currentEntryCategory={entry.category}
            presets={presets}
            availableEntries={availableEntriesWithoutSelf}
            initialData={{
              ...editingLink,
              toEntryId: editingLink.fromEntryId === entry.id
                ? editingLink.toEntryId
                : editingLink.fromEntryId,
            }}
            onSubmit={handleEditSubmit}
            onCancel={onClose}
          />
        ) : null}
      </div>
    </Modal>
  );
}
