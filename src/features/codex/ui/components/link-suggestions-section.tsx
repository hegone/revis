"use client";

import { useState, useCallback } from "react";
import { Sparkles, Check, X, Pencil } from "lucide-react";
import type { CodexEntry, CodexSuggestion, CodexEntryLink } from "@/core/types/codex";
import { linkSuggestionPayloadSchema } from "@/core/types/codex";
import { Button } from "@/core/ui/button";
import { CategoryIcon } from "@/features/codex/ui/components/category-icon";
import { DetailSection } from "@/features/codex/ui/components/detail-section";
import { EntryLinkForm } from "@/features/codex/ui/components/entry-link-form";
import { resolveLinkSuggestionAction } from "@/features/codex/actions";

interface LinkSuggestionsSectionProps {
  suggestions: CodexSuggestion[];
  allEntries: CodexEntry[];
  workId: string;
  onSuggestionResolved: (
    suggestionId: string,
    resolution: "approved" | "rejected" | "modified",
    newLink?: CodexEntryLink,
  ) => void;
}

export function LinkSuggestionsSection({
  suggestions,
  allEntries,
  workId,
  onSuggestionResolved,
}: LinkSuggestionsSectionProps) {
  const [modifyingId, setModifyingId] = useState<string | null>(null);
  const [resolvingIds, setResolvingIds] = useState<Set<string>>(new Set());

  const entryMap = new Map(allEntries.map((e) => [e.id, e]));

  const handleResolve = useCallback(
    async (
      suggestionId: string,
      resolution: "approved" | "rejected",
    ) => {
      setResolvingIds((prev) => new Set(prev).add(suggestionId));
      try {
        const result = await resolveLinkSuggestionAction({
          workId,
          suggestionId,
          resolution,
        });
        if (result.success) {
          onSuggestionResolved(suggestionId, resolution, result.data.link);
        }
      } finally {
        setResolvingIds((prev) => {
          const next = new Set(prev);
          next.delete(suggestionId);
          return next;
        });
      }
    },
    [workId, onSuggestionResolved],
  );

  const handleModifySubmit = useCallback(
    async (
      suggestionId: string,
      formData: {
        linkType?: string;
        description?: string;
        startEpisode?: number | null;
        endEpisode?: number | null;
      },
    ) => {
      // Find the suggestion to get the original payload
      const suggestion = suggestions.find((s) => s.id === suggestionId);
      if (!suggestion) return;

      const originalPayload = linkSuggestionPayloadSchema.safeParse(suggestion.suggestedData);
      if (!originalPayload.success) return;

      setResolvingIds((prev) => new Set(prev).add(suggestionId));
      try {
        const result = await resolveLinkSuggestionAction({
          workId,
          suggestionId,
          resolution: "modified",
          modifiedPayload: {
            toEntryId: originalPayload.data.toEntryId,
            linkType: formData.linkType ?? originalPayload.data.linkType,
            description: formData.description ?? originalPayload.data.description,
            startEpisode:
              formData.startEpisode === null
                ? undefined
                : (formData.startEpisode ?? originalPayload.data.startEpisode),
            endEpisode:
              formData.endEpisode === null
                ? undefined
                : (formData.endEpisode ?? originalPayload.data.endEpisode),
          },
        });
        if (result.success) {
          onSuggestionResolved(suggestionId, "modified", result.data.link);
          setModifyingId(null);
        }
      } finally {
        setResolvingIds((prev) => {
          const next = new Set(prev);
          next.delete(suggestionId);
          return next;
        });
      }
    },
    [workId, suggestions, onSuggestionResolved],
  );

  const pendingRelationSuggestions = suggestions.filter(
    (s) => s.status === "pending" && s.suggestionType === "new_relation",
  );

  if (pendingRelationSuggestions.length === 0) return null;

  return (
    <DetailSection title="AI 연결 제안">
      <div className="space-y-2">
        {pendingRelationSuggestions.map((suggestion) => {
          const payload = linkSuggestionPayloadSchema.safeParse(suggestion.suggestedData);
          if (!payload.success) return null;

          const fromEntry = suggestion.targetEntryId
            ? entryMap.get(suggestion.targetEntryId)
            : undefined;
          const toEntry = entryMap.get(payload.data.toEntryId);
          const isResolving = resolvingIds.has(suggestion.id);

          if (modifyingId === suggestion.id) {
            return (
              <div key={suggestion.id} className="rounded-lg border border-info/20 bg-info/5 p-3">
                <div className="mb-2 flex items-center gap-1 text-xs text-info">
                  <Sparkles size={12} />
                  <span>제안 수정</span>
                </div>
                <EntryLinkForm
                  mode="edit"
                  initialData={{
                    linkType: payload.data.linkType,
                    description: payload.data.description,
                    startEpisode: payload.data.startEpisode,
                    endEpisode: payload.data.endEpisode,
                  }}
                  onSubmit={(formData) => handleModifySubmit(suggestion.id, formData)}
                  onCancel={() => setModifyingId(null)}
                  isSubmitting={isResolving}
                />
              </div>
            );
          }

          return (
            <div
              key={suggestion.id}
              className="rounded-lg border border-info/20 bg-info/5 p-3"
            >
              <div className="mb-2 flex items-center gap-1 text-xs text-info">
                <Sparkles size={12} />
                <span>AI 제안</span>
              </div>

              <div className="mb-2 flex items-center gap-2 text-sm">
                {fromEntry && (
                  <>
                    <CategoryIcon category={fromEntry.category} size={14} />
                    <span className="font-medium text-ink">{fromEntry.name}</span>
                  </>
                )}
                <span className="text-ink-muted">→</span>
                {toEntry && (
                  <>
                    <CategoryIcon category={toEntry.category} size={14} />
                    <span className="font-medium text-ink">{toEntry.name}</span>
                  </>
                )}
              </div>

              <div className="mb-2 text-xs text-ink-muted">
                <span className="rounded bg-surface px-1.5 py-0.5 font-medium">
                  {payload.data.linkType}
                </span>
                {payload.data.description && (
                  <span className="ml-2">{payload.data.description}</span>
                )}
              </div>

              {suggestion.reasoning && (
                <p className="mb-3 text-xs italic text-ink-muted">
                  {suggestion.reasoning}
                </p>
              )}

              <div className="flex gap-1.5">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleResolve(suggestion.id, "approved")}
                  disabled={isResolving}
                  className="gap-1 text-xs text-success"
                >
                  <Check size={12} />
                  승인
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleResolve(suggestion.id, "rejected")}
                  disabled={isResolving}
                  className="gap-1 text-xs text-error"
                >
                  <X size={12} />
                  거부
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setModifyingId(suggestion.id)}
                  disabled={isResolving}
                  className="gap-1 text-xs text-info"
                >
                  <Pencil size={12} />
                  수정
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </DetailSection>
  );
}
