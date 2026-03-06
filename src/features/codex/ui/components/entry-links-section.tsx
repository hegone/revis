"use client";

import { useState, useCallback, useMemo } from "react";
import dynamic from "next/dynamic";
import { Plus, Pencil, Trash2 } from "lucide-react";
import type {
  CodexCategory,
  CodexEntry,
  CodexEntryLinkWithDetails,
  RelationPreset,
  RelationPresetKey,
} from "@/core/types/codex";
import { Button } from "@/core/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/core/ui/alert-dialog";
import { logger } from "@/core/utils/logger";
import { useToast } from "@/core/ui/toast";
import { CategoryIcon } from "@/features/codex/ui/components/category-icon";
import { CollapsibleSection } from "@/features/codex/ui/components/collapsible-section";
import { formatEpisodeRange } from "@/features/codex/ui/codex-utils";
import {
  createEntryLinkAction,
  updateEntryLinkAction,
  deleteEntryLinkAction,
} from "@/features/codex/actions";

const LazyEntryLinkModal = dynamic(
  () => import("./entry-link-modal").then((m) => ({ default: m.EntryLinkModal })),
  { ssr: false },
);

interface EntryLinksSectionProps {
  entry: CodexEntry;
  links: CodexEntryLinkWithDetails[];
  presets: RelationPreset[];
  allEntries: Array<{ id: string; name: string; category: CodexCategory }>;
  workId: string;
  onLinksChange: (links: CodexEntryLinkWithDetails[]) => void;
  onEntryClick: (entryId: string) => void;
  onQuickCreate: (options?: { initialCategory?: CodexCategory; allowedCategories?: CodexCategory[] }) => void;
  preselectedToEntryId?: string | null;
}

/** Renders inline property values, e.g. "직책: 두목" */
function renderPropertyValues(
  properties: Record<string, unknown>,
  preset: RelationPreset,
): React.ReactNode[] {
  const chips: React.ReactNode[] = [];

  for (const field of preset.propertyFields) {
    const value = properties[field.key];
    if (value === undefined || value === null || value === "") continue;
    chips.push(
      <span
        key={field.key}
        className="inline-flex items-center rounded bg-bg-alt px-1.5 py-0.5 text-[10px] text-ink-muted"
      >
        {field.label}: {String(value)}
      </span>,
    );
  }

  return chips;
}

export function EntryLinksSection({
  entry,
  links,
  presets,
  allEntries,
  workId,
  onLinksChange,
  onEntryClick,
  onQuickCreate,
  preselectedToEntryId,
}: EntryLinksSectionProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "edit">("create");
  const [editingLink, setEditingLink] = useState<CodexEntryLinkWithDetails | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingLinkId, setDeletingLinkId] = useState<string | null>(null);
  const { addToast } = useToast();
  const entryId = entry.id;

  const presetByKey = useMemo(
    () => new Map(presets.map((p) => [p.key, p] as const)),
    [presets],
  );

  // Group links by presetKey.
  const groupedLinks = useMemo(() => {
    const groups = new Map<
      RelationPresetKey,
      { presetKey: RelationPresetKey; links: CodexEntryLinkWithDetails[] }
    >();

    for (const link of links) {
      const key = link.presetKey;
      const existing = groups.get(key);
      if (existing) {
        existing.links.push(link);
      } else {
        groups.set(key, { presetKey: link.presetKey, links: [link] });
      }
    }

    return Array.from(groups.values());
  }, [links]);

  const handleCreate = useCallback(
    async (formData: {
      toEntryId: string;
      presetKey: RelationPresetKey;
      properties: Record<string, unknown>;
      description?: string;
      startEpisode?: number;
      endEpisode?: number;
    }) => {
      setIsSubmitting(true);
      try {
        const actionResult = await createEntryLinkAction({
          workId,
          fromEntryId: entry.id,
          toEntryId: formData.toEntryId,
          presetKey: formData.presetKey,
          properties: formData.properties,
          description: formData.description,
          startEpisode: formData.startEpisode,
          endEpisode: formData.endEpisode,
        });
        if (!actionResult.success) {
          addToast(actionResult.error.message, "error");
          return;
        }

        const targetEntry = allEntries.find((e) => e.id === formData.toEntryId);
        if (targetEntry) {
          const fullLink: CodexEntryLinkWithDetails = {
            ...actionResult.data.link,
            fromEntry: { id: entry.id, name: entry.name, category: entry.category },
            toEntry: { id: targetEntry.id, name: targetEntry.name, category: targetEntry.category },
          };
          onLinksChange([fullLink, ...links]);
          setModalOpen(false);
        }
      } catch (error) {
        logger.error(
          "codex_entry_links_section.create_failed",
          { workId, entryId: entry.id },
          error,
        );
        addToast("관계 추가 중 오류가 발생했습니다.", "error");
      } finally {
        setIsSubmitting(false);
      }
    },
    [workId, entry, links, allEntries, onLinksChange, addToast],
  );

  const handleUpdate = useCallback(
    async (formData: {
      presetKey?: RelationPresetKey;
      properties?: Record<string, unknown>;
      description?: string | null;
      startEpisode?: number | null;
      endEpisode?: number | null;
    }) => {
      if (!editingLink) return;
      setIsSubmitting(true);
      try {
        const actionResult = await updateEntryLinkAction({
          workId,
          linkId: editingLink.id,
          ...formData,
        });
        if (!actionResult.success) {
          addToast(actionResult.error.message, "error");
          return;
        }

        const fullLink: CodexEntryLinkWithDetails = {
          ...actionResult.data.link,
          fromEntry: editingLink.fromEntry,
          toEntry: editingLink.toEntry,
        };
        onLinksChange(
          links.map((l) => (l.id === editingLink.id ? fullLink : l)),
        );
        setEditingLink(null);
        setModalOpen(false);
      } catch (error) {
        logger.error(
          "codex_entry_links_section.update_failed",
          { workId, entryId, linkId: editingLink.id },
          error,
        );
        addToast("관계 편집 중 오류가 발생했습니다.", "error");
      } finally {
        setIsSubmitting(false);
      }
    },
    [workId, entryId, editingLink, links, onLinksChange, addToast],
  );

  const handleDeleteConfirm = useCallback(
    async () => {
      if (!deletingLinkId) return;
      setIsSubmitting(true);
      try {
        const actionResult = await deleteEntryLinkAction({ workId, linkId: deletingLinkId });
        if (!actionResult.success) {
          addToast(actionResult.error.message, "error");
          return;
        }
        onLinksChange(links.filter((l) => l.id !== deletingLinkId));
      } catch (error) {
        logger.error(
          "codex_entry_links_section.delete_failed",
          { workId, entryId, linkId: deletingLinkId },
          error,
        );
        addToast("관계 삭제 중 오류가 발생했습니다.", "error");
      } finally {
        setIsSubmitting(false);
        setDeletingLinkId(null);
      }
    },
    [workId, entryId, deletingLinkId, links, onLinksChange, addToast],
  );

  /** Resolve direction-aware display label and the other entry's info */
  const resolveDirection = (link: CodexEntryLinkWithDetails) => {
    const isOutgoing = link.fromEntryId === entryId;
    const preset = presetByKey.get(link.presetKey);
    return {
      label: isOutgoing ? preset?.label ?? link.presetKey : preset?.reverseLabel ?? link.presetKey,
      otherEntry: isOutgoing ? link.toEntry : link.fromEntry,
    };
  };

  const renderLinkRow = (link: CodexEntryLinkWithDetails) => {
    const { label, otherEntry } = resolveDirection(link);
    const episodeRange = formatEpisodeRange(link.startEpisode, link.endEpisode, { compact: true });
    const preset = presetByKey.get(link.presetKey);
    const metaChips = preset ? renderPropertyValues(link.properties, preset) : [];

    return (
      <div
        key={link.id}
        className="group flex items-center gap-2 rounded-lg px-3 py-2 transition-colors duration-150 hover:bg-bg-alt"
      >
        <button
          type="button"
          onClick={() => onEntryClick(otherEntry.id)}
          className="flex min-w-0 flex-1 items-center gap-2 rounded text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50"
        >
          <CategoryIcon category={otherEntry.category} size={14} showBackground />
          <span className="shrink-0 text-[10px] font-medium text-ink-muted">
            {label}
          </span>
          <span className="truncate text-sm font-medium text-ink">
            {otherEntry.name}
          </span>
        </button>

        {/* Inline property values */}
        {metaChips.length > 0 && (
          <div className="flex shrink-0 items-center gap-1">{metaChips}</div>
        )}

        {episodeRange && (
          <span className="shrink-0 text-[10px] text-ink-muted">{episodeRange}</span>
        )}

        {link.source === "ai" && (
          <span className="shrink-0 rounded bg-info/10 px-1.5 py-0.5 text-[10px] text-info">
            AI
          </span>
        )}

        <div className="flex shrink-0 gap-0.5 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
          <button
            type="button"
            onClick={() => {
              setEditingLink(link);
              setModalMode("edit");
              setModalOpen(true);
            }}
            className="rounded p-1 text-ink-muted transition-colors duration-150 hover:bg-surface hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50"
            aria-label="관계 편집"
          >
            <Pencil size={12} />
          </button>
          <button
            type="button"
            onClick={() => setDeletingLinkId(link.id)}
            disabled={isSubmitting}
            className="rounded p-1 text-ink-muted transition-colors duration-150 hover:bg-error/10 hover:text-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-coral/50"
            aria-label="관계 삭제"
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>
    );
  };

  const hasLinks = links.length > 0;

  return (
    <CollapsibleSection
      title="관계"
      sectionKey="entry-links"
      count={links.length}
      defaultOpen
    >
      {hasLinks ? (
        <div className="space-y-4">
          {groupedLinks.map(({ presetKey, links: groupLinks }) => {
            const preset = presetByKey.get(presetKey);
            return (
              <div key={presetKey}>
                <div className="mb-1 px-3 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                  {preset ? `${preset.label} / ${preset.reverseLabel}` : presetKey}
                </div>
                <div className="space-y-0.5">{groupLinks.map(renderLinkRow)}</div>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="px-3 text-xs text-ink-muted">관계가 없습니다.</p>
      )}

      <Button
        variant="ghost"
        size="sm"
        onClick={() => {
          setEditingLink(null);
          setModalMode("create");
          setModalOpen(true);
        }}
        className="mt-2 gap-1 text-xs"
      >
        <Plus size={14} />
        관계 추가
      </Button>

      {modalOpen && (
        <LazyEntryLinkModal
          open
          onClose={() => {
            setModalOpen(false);
            setEditingLink(null);
          }}
          mode={modalMode}
          entry={entry}
          presets={presets}
          availableEntries={allEntries}
          editingLink={editingLink}
          onSubmitCreate={handleCreate}
          onSubmitEdit={handleUpdate}
          onQuickCreate={onQuickCreate}
          preselectedToEntryId={preselectedToEntryId}
        />
      )}

      <AlertDialog open={deletingLinkId !== null} onOpenChange={(open) => { if (!open) setDeletingLinkId(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>관계 삭제</AlertDialogTitle>
            <AlertDialogDescription>
              이 관계를 삭제하시겠습니까? 이 작업은 되돌릴 수 없습니다.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSubmitting}>취소</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteConfirm} disabled={isSubmitting}>
              <Trash2 size={14} />
              삭제
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </CollapsibleSection>
  );
}
