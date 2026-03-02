"use client";

import { useState, useCallback, useMemo } from "react";
import { Sparkles, Check, X, Pencil } from "lucide-react";
import type {
  CodexEntry,
  CodexSuggestion,
  CodexEntryLink,
  RelationshipPreset,
} from "@/core/types/codex";
import { linkSuggestionPayloadSchema } from "@/core/types/codex";
import { Button } from "@/core/ui/button";
import { CategoryIcon } from "@/features/codex/ui/components/category-icon";
import { DetailSection } from "@/features/codex/ui/components/detail-section";
import { EntryLinkForm } from "@/features/codex/ui/components/entry-link-form";
import { resolveLinkSuggestionAction } from "@/features/codex/actions";

interface LinkSuggestionsSectionProps {
  suggestions: CodexSuggestion[];
  allEntries: CodexEntry[];
  presets: RelationshipPreset[];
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
  presets,
  workId,
  onSuggestionResolved,
}: LinkSuggestionsSectionProps) {
  const [modifyingId, setModifyingId] = useState<string | null>(null);
  const [resolvingIds, setResolvingIds] = useState<Set<string>>(new Set());

  const entryMap = new Map(allEntries.map((e) => [e.id, e]));

  const presetBySlug = useMemo(
    () => new Map(presets.map((p) => [p.slug, p])),
    [presets],
  );

  const resolvePresetLabel = useCallback(
    (slug: string): string => presetBySlug.get(slug)?.label ?? slug,
    [presetBySlug],
  );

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
        presetId: string;
        toEntryId: string;
        meta: Record<string, unknown>;
        note?: string;
        startEpisode?: number;
        endEpisode?: number;
      },
    ) => {
      // Find the suggestion to get the original payload
      const suggestion = suggestions.find((s) => s.id === suggestionId);
      if (!suggestion) return;

      const originalPayload = linkSuggestionPayloadSchema.safeParse(suggestion.suggestedData);
      if (!originalPayload.success) return;

      // Resolve preset slug from the submitted presetId
      const matchedPreset = presets.find((p) => p.id === formData.presetId);
      const newPresetSlug = matchedPreset?.slug ?? originalPayload.data.presetSlug;

      setResolvingIds((prev) => new Set(prev).add(suggestionId));
      try {
        const result = await resolveLinkSuggestionAction({
          workId,
          suggestionId,
          resolution: "modified",
          modifiedPayload: {
            toEntryId: formData.toEntryId || originalPayload.data.toEntryId,
            presetSlug: newPresetSlug,
            meta: formData.meta,
            note: formData.note,
            startEpisode: formData.startEpisode,
            endEpisode: formData.endEpisode,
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
    [workId, suggestions, presets, onSuggestionResolved],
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
          const matchedPreset = presetBySlug.get(payload.data.presetSlug);

          if (modifyingId === suggestion.id) {
            return (
              <div key={suggestion.id} className="rounded-lg border border-info/20 bg-info/5 p-3">
                <div className="mb-2 flex items-center gap-1 text-xs text-info">
                  <Sparkles size={12} />
                  <span>제안 수정</span>
                </div>
                <EntryLinkForm
                  mode="edit"
                  currentEntryCategory={fromEntry?.category ?? "character"}
                  presets={presets}
                  availableEntries={allEntries.map((e) => ({
                    id: e.id,
                    name: e.name,
                    category: e.category,
                  }))}
                  initialData={{
                    presetId: matchedPreset?.id,
                    toEntryId: payload.data.toEntryId,
                    meta: payload.data.meta ?? {},
                    note: payload.data.note ?? null,
                    startEpisode: payload.data.startEpisode ?? null,
                    endEpisode: payload.data.endEpisode ?? null,
                    preset: matchedPreset,
                  }}
                  onSubmit={(formData) => handleModifySubmit(suggestion.id, formData)}
                  onCancel={() => setModifyingId(null)}
                />
              </div>
            );
          }

          return (
            <div
              key={suggestion.id}
              role="region"
              aria-label={`AI 연결 제안: ${fromEntry?.name ?? "알 수 없음"} → ${toEntry?.name ?? "알 수 없음"}`}
              className="animate-fade-in rounded-lg border border-info/20 bg-info/5 p-3"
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
                  {resolvePresetLabel(payload.data.presetSlug)}
                </span>
                {payload.data.note && (
                  <span className="ml-2">{payload.data.note}</span>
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
                  className="gap-1 text-xs text-success transition-colors duration-150 hover:bg-success/10"
                  aria-label={`${toEntry?.name ?? "항목"} 연결 승인`}
                >
                  <Check size={12} />
                  승인
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleResolve(suggestion.id, "rejected")}
                  disabled={isResolving}
                  className="gap-1 text-xs text-error transition-colors duration-150 hover:bg-error/10"
                  aria-label={`${toEntry?.name ?? "항목"} 연결 거부`}
                >
                  <X size={12} />
                  거부
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setModifyingId(suggestion.id)}
                  disabled={isResolving}
                  className="gap-1 text-xs text-info transition-colors duration-150 hover:bg-info/10"
                  aria-label={`${toEntry?.name ?? "항목"} 연결 수정`}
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
