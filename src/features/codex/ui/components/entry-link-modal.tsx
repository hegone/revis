"use client";

import { useCallback } from "react";
import type {
  CodexCategory,
  CodexEntry,
  CodexEntryLinkWithDetails,
  RelationshipPreset,
} from "@/core/types/codex";
import { Modal } from "@/core/ui/modal";
import { EntryLinkForm } from "@/features/codex/ui/components/entry-link-form";

interface EntryLinkModalProps {
  open: boolean;
  onClose: () => void;
  mode: "create" | "edit";
  entry: CodexEntry;
  presets: RelationshipPreset[];
  availableEntries: Array<{ id: string; name: string; category: CodexCategory }>;
  editingLink?: CodexEntryLinkWithDetails | null;
  onSubmitCreate: (formData: {
    toEntryId: string;
    presetId: string;
    meta: Record<string, unknown>;
    note?: string;
    startEpisode?: number;
    endEpisode?: number;
  }) => void;
  onSubmitEdit: (formData: {
    presetId?: string;
    meta?: Record<string, unknown>;
    note?: string | null;
    startEpisode?: number | null;
    endEpisode?: number | null;
  }) => void;
  onQuickCreate?: (targetCategory: CodexCategory) => void;
}

export function EntryLinkModal({
  open,
  onClose,
  mode,
  entry,
  presets,
  availableEntries,
  editingLink,
  onSubmitCreate,
  onSubmitEdit,
  onQuickCreate,
}: EntryLinkModalProps) {
  const formKey = `${mode}:${editingLink?.id ?? "new"}`;

  const handleCreateSubmit = useCallback(
    (formData: {
      presetId: string;
      toEntryId: string;
      meta: Record<string, unknown>;
      note?: string;
      startEpisode?: number;
      endEpisode?: number;
    }) => {
      onSubmitCreate(formData);
    },
    [onSubmitCreate],
  );

  const handleEditSubmit = useCallback(
    (formData: {
      presetId: string;
      toEntryId: string;
      meta: Record<string, unknown>;
      note?: string;
      startEpisode?: number;
      endEpisode?: number;
    }) => {
      onSubmitEdit({
        presetId: formData.presetId,
        meta: formData.meta,
        note: formData.note ?? null,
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
            currentEntryCategory={entry.category}
            presets={presets}
            availableEntries={availableEntries.filter((e) => e.id !== entry.id)}
            onSubmit={handleCreateSubmit}
            onCancel={onClose}
            onQuickCreate={onQuickCreate}
          />
        ) : editingLink ? (
          <EntryLinkForm
            key={formKey}
            mode="edit"
            bare
            currentEntryCategory={entry.category}
            presets={presets}
            availableEntries={availableEntries.filter((e) => e.id !== entry.id)}
            initialData={{
              presetId: editingLink.presetId,
              preset: editingLink.preset,
              toEntryId: editingLink.fromEntryId === entry.id
                ? editingLink.toEntryId
                : editingLink.fromEntryId,
              meta: editingLink.meta,
              note: editingLink.note ?? undefined,
              startEpisode: editingLink.startEpisode ?? undefined,
              endEpisode: editingLink.endEpisode ?? undefined,
            }}
            onSubmit={handleEditSubmit}
            onCancel={onClose}
          />
        ) : null}
      </div>
    </Modal>
  );
}
