"use client";

import { useState, useCallback, useMemo } from "react";
import { Plus, Pencil, Trash2, ArrowRight } from "lucide-react";
import type { CodexEntry, CodexEntryLink } from "@/core/types/codex";
import { Button } from "@/core/ui/button";
import { CategoryIcon } from "@/features/codex/ui/components/category-icon";
import { DetailSection } from "@/features/codex/ui/components/detail-section";
import { EntryLinkForm } from "@/features/codex/ui/components/entry-link-form";
import {
  createEntryLinkAction,
  updateEntryLinkAction,
  deleteEntryLinkAction,
} from "@/features/codex/actions";

interface EntryLinksSectionProps {
  entry: CodexEntry;
  links: CodexEntryLink[];
  allEntries: CodexEntry[];
  workId: string;
  onLinksChange: (links: CodexEntryLink[]) => void;
  onEntryClick: (entryId: string) => void;
}

function formatEpisodeRange(start: number | null, end: number | null): string | null {
  if (!start && !end) return null;
  if (start && end) return `${start}–${end}화`;
  if (start) return `${start}화~`;
  return `~${end}화`;
}

export function EntryLinksSection({
  entry,
  links,
  allEntries,
  workId,
  onLinksChange,
  onEntryClick,
}: EntryLinksSectionProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingLink, setEditingLink] = useState<CodexEntryLink | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const entryMap = useMemo(
    () => new Map(allEntries.map((e) => [e.id, e])),
    [allEntries],
  );

  const outgoing = links.filter((l) => l.fromEntryId === entry.id);
  const incoming = links.filter((l) => l.toEntryId === entry.id);

  const getOtherEntry = useCallback(
    (link: CodexEntryLink) => {
      const otherId = link.fromEntryId === entry.id ? link.toEntryId : link.fromEntryId;
      return entryMap.get(otherId);
    },
    [entry.id, entryMap],
  );

  const handleCreate = useCallback(
    async (formData: {
      toEntryId: string;
      linkType: string;
      description?: string;
      startEpisode?: number;
      endEpisode?: number;
    }) => {
      setIsSubmitting(true);
      try {
        const result = await createEntryLinkAction({
          workId,
          fromEntryId: entry.id,
          toEntryId: formData.toEntryId,
          linkType: formData.linkType,
          description: formData.description,
          startEpisode: formData.startEpisode,
          endEpisode: formData.endEpisode,
        });
        if (result.success) {
          onLinksChange([result.data.link, ...links]);
          setShowForm(false);
        }
      } finally {
        setIsSubmitting(false);
      }
    },
    [workId, entry.id, links, onLinksChange],
  );

  const handleUpdate = useCallback(
    async (formData: {
      linkType?: string;
      description?: string;
      startEpisode?: number | null;
      endEpisode?: number | null;
    }) => {
      if (!editingLink) return;
      setIsSubmitting(true);
      try {
        const result = await updateEntryLinkAction({
          workId,
          linkId: editingLink.id,
          ...formData,
        });
        if (result.success) {
          onLinksChange(links.map((l) => (l.id === editingLink.id ? result.data.link : l)));
          setEditingLink(null);
        }
      } finally {
        setIsSubmitting(false);
      }
    },
    [workId, editingLink, links, onLinksChange],
  );

  const handleDelete = useCallback(
    async (linkId: string) => {
      setIsSubmitting(true);
      try {
        const result = await deleteEntryLinkAction({ workId, linkId });
        if (result.success) {
          onLinksChange(links.filter((l) => l.id !== linkId));
        }
      } finally {
        setIsSubmitting(false);
      }
    },
    [workId, links, onLinksChange],
  );

  const renderLinkRow = (link: CodexEntryLink) => {
    const otherEntry = getOtherEntry(link);
    if (!otherEntry) return null;

    const episodeRange = formatEpisodeRange(link.startEpisode, link.endEpisode);

    return (
      <div
        key={link.id}
        className="group flex items-center gap-2 rounded-lg px-3 py-2 transition-colors hover:bg-bg-alt"
      >
        <button
          type="button"
          onClick={() => onEntryClick(otherEntry.id)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <CategoryIcon category={otherEntry.category} size={14} />
          <span className="truncate text-sm font-medium text-ink">
            {otherEntry.name}
          </span>
          <span className="shrink-0 text-xs text-ink-muted">— {link.linkType}</span>
        </button>

        {episodeRange && (
          <span className="shrink-0 text-[10px] text-ink-muted">{episodeRange}</span>
        )}

        {link.source === "ai" && (
          <span className="shrink-0 rounded bg-info/10 px-1.5 py-0.5 text-[10px] text-info">
            AI
          </span>
        )}

        <div className="flex shrink-0 gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
          <button
            type="button"
            onClick={() => setEditingLink(link)}
            className="rounded p-1 text-ink-muted hover:bg-surface hover:text-ink"
            aria-label="연결 편집"
          >
            <Pencil size={12} />
          </button>
          <button
            type="button"
            onClick={() => handleDelete(link.id)}
            disabled={isSubmitting}
            className="rounded p-1 text-ink-muted hover:bg-error/10 hover:text-error"
            aria-label="연결 삭제"
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>
    );
  };

  const hasLinks = outgoing.length > 0 || incoming.length > 0;

  return (
    <DetailSection title="연결">
      {hasLinks ? (
        <div className="space-y-3">
          {outgoing.length > 0 && (
            <div>
              <div className="mb-1 flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                <ArrowRight size={10} />
                <span>나가는 연결</span>
              </div>
              <div className="space-y-0.5">{outgoing.map(renderLinkRow)}</div>
            </div>
          )}
          {incoming.length > 0 && (
            <div>
              <div className="mb-1 flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-ink-muted">
                <ArrowRight size={10} className="rotate-180" />
                <span>들어오는 연결</span>
              </div>
              <div className="space-y-0.5">{incoming.map(renderLinkRow)}</div>
            </div>
          )}
        </div>
      ) : (
        <p className="text-xs text-ink-muted">연결된 항목이 없습니다.</p>
      )}

      {/* Add / Edit form */}
      {editingLink ? (
        <EntryLinkForm
          mode="edit"
          initialData={{
            linkType: editingLink.linkType,
            description: editingLink.description ?? undefined,
            startEpisode: editingLink.startEpisode ?? undefined,
            endEpisode: editingLink.endEpisode ?? undefined,
          }}
          onSubmit={handleUpdate}
          onCancel={() => setEditingLink(null)}
          isSubmitting={isSubmitting}
        />
      ) : showForm ? (
        <EntryLinkForm
          mode="create"
          availableEntries={allEntries.filter((e) => e.id !== entry.id)}
          onSubmit={handleCreate}
          onCancel={() => setShowForm(false)}
          isSubmitting={isSubmitting}
        />
      ) : (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setShowForm(true)}
          className="mt-2 gap-1 text-xs"
        >
          <Plus size={14} />
          연결 추가
        </Button>
      )}
    </DetailSection>
  );
}
