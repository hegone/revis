"use client";

import {
  useCallback,
  useMemo,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import type {
  CodexCategory,
  CodexEntry,
  RelationPreset,
  RelationPresetKey,
} from "@/core/types/codex";
import { codexCategorySchema } from "@/core/types/codex";
import {
  createEntryLinkAction,
  listCodexEntriesAction,
} from "@/features/codex/actions";
import { logger } from "@/core/utils/logger";

/**
 * Canonical category order for codex entry creation flows.
 */
export const CODEX_ENTRY_CREATION_CATEGORIES: CodexCategory[] = [
  ...codexCategorySchema.options,
];

/**
 * Draft relation payload captured before a codex entry is created.
 */
export interface CodexEntryPendingLinkDraft {
  presetKey: RelationPresetKey;
  toEntryId: string;
  properties: Record<string, unknown>;
  description?: string;
  startEpisode?: number;
  endEpisode?: number;
}

/**
 * Entry option used by relation draft UI during codex entry creation.
 */
export interface CodexEntryCreationAvailableEntry {
  id: string;
  name: string;
  category: CodexCategory;
}

interface CodexEntryCreationActionResult {
  success: boolean;
  data?: { entry: CodexEntry };
  error?: { code: string; message: string };
}

/**
 * Base payload shared by quick-create and page-level creation submit paths.
 */
export interface CodexEntryCreationBaseInput {
  workId: string;
  category: CodexCategory;
  name: string;
  description?: string;
}

interface UseCodexEntryCreationFlowInput {
  workId: string;
  presets: readonly RelationPreset[];
  addToast: (message: string, type?: "success" | "error") => void;
  actionContext: "codex_quick_create_modal" | "codex_new_entry_page";
  createEntryAction: (input: unknown) => Promise<CodexEntryCreationActionResult>;
  inlineCreateAction?: (input: unknown) => Promise<CodexEntryCreationActionResult>;
  availableEntries?: CodexEntryCreationAvailableEntry[];
  setAvailableEntries?: Dispatch<SetStateAction<CodexEntryCreationAvailableEntry[]>>;
}

interface SubmitCodexEntryCreationInput {
  selectedCategory: CodexCategory | null;
  entryName: string;
  description?: string;
  mapCreateInput?: (baseInput: CodexEntryCreationBaseInput) => unknown;
  onCreated: (entry: CodexEntry) => Promise<void> | void;
}

/**
 * Shared owner for codex entry creation behavior used by both quick-create modal and new-entry page.
 * Owns category source, relation draft state, entry preload, payload shaping, and submit orchestration.
 */
export function useCodexEntryCreationFlow({
  workId,
  presets,
  addToast,
  actionContext,
  createEntryAction,
  inlineCreateAction,
  availableEntries: controlledAvailableEntries,
  setAvailableEntries: controlledSetAvailableEntries,
}: UseCodexEntryCreationFlowInput) {
  const [localAvailableEntries, setLocalAvailableEntries] = useState<
    CodexEntryCreationAvailableEntry[]
  >([]);
  const [pendingLinks, setPendingLinks] = useState<CodexEntryPendingLinkDraft[]>([]);
  const [showLinkForm, setShowLinkForm] = useState(false);
  const [preselectedToEntryId, setPreselectedToEntryId] = useState<string | null>(
    null,
  );
  const [creating, setCreating] = useState(false);

  const availableEntries = controlledAvailableEntries ?? localAvailableEntries;
  const setAvailableEntries =
    controlledSetAvailableEntries ?? setLocalAvailableEntries;

  const presetByKey = useMemo(
    () => new Map(presets.map((preset) => [preset.key, preset] as const)),
    [presets],
  );

  const resolvedPendingLinks = useMemo(
    () =>
      pendingLinks.map((pendingLink) => {
        const preset = presetByKey.get(pendingLink.presetKey);
        const targetEntry = availableEntries.find(
          (entry) => entry.id === pendingLink.toEntryId,
        );
        return {
          presetLabel: preset?.label ?? pendingLink.presetKey,
          targetName: targetEntry?.name ?? "알 수 없음",
          targetCategory: targetEntry?.category,
        };
      }),
    [pendingLinks, presetByKey, availableEntries],
  );

  const loadAvailableEntries = useCallback(async () => {
    try {
      const entriesResult = await listCodexEntriesAction({ workId });
      if (entriesResult.success) {
        setAvailableEntries(entriesResult.data.entries);
      }
    } catch (error) {
      logger.warn(`${actionContext}.entries_preload_failed`, { workId }, error);
    }
  }, [actionContext, setAvailableEntries, workId]);

  const addAvailableEntry = useCallback(
    (entry: CodexEntryCreationAvailableEntry) => {
      setAvailableEntries((prev) => [entry, ...prev.filter((existing) => existing.id !== entry.id)]);
    },
    [setAvailableEntries],
  );

  const createInlineEntry = useCallback(
    async (input: {
      name: string;
      category: CodexCategory;
    }): Promise<CodexEntryCreationAvailableEntry | null> => {
      if (!inlineCreateAction) return null;

      try {
        const actionResult = await inlineCreateAction({
          workId,
          name: input.name,
          category: input.category,
        });

        if (!actionResult.success || !actionResult.data?.entry) {
          addToast(actionResult.error?.message ?? "항목 생성에 실패했습니다.", "error");
          return null;
        }

        const createdEntry = {
          id: actionResult.data.entry.id,
          name: actionResult.data.entry.name,
          category: actionResult.data.entry.category,
        } satisfies CodexEntryCreationAvailableEntry;
        addAvailableEntry(createdEntry);
        return createdEntry;
      } catch (error) {
        logger.error(
          `${actionContext}.inline_create_failed`,
          { workId, category: input.category },
          error,
        );
        addToast("항목 생성에 실패했습니다.", "error");
        return null;
      }
    },
    [actionContext, addAvailableEntry, addToast, inlineCreateAction, workId],
  );

  const addPendingLink = useCallback((draft: CodexEntryPendingLinkDraft) => {
    setPendingLinks((prev) => [...prev, draft]);
    setShowLinkForm(false);
    setPreselectedToEntryId(null);
  }, []);

  const removePendingLink = useCallback((index: number) => {
    setPendingLinks((prev) => prev.filter((_, currentIndex) => currentIndex !== index));
  }, []);

  const resetPendingLinkDrafts = useCallback(() => {
    setPendingLinks([]);
    setShowLinkForm(false);
    setPreselectedToEntryId(null);
  }, []);

  const submitEntryCreation = useCallback(
    async ({
      selectedCategory,
      entryName,
      description,
      mapCreateInput,
      onCreated,
    }: SubmitCodexEntryCreationInput): Promise<CodexEntry | null> => {
      if (creating || !selectedCategory) return null;

      const trimmedEntryName = entryName.trim();
      if (!trimmedEntryName) return null;

      const trimmedDescription = description?.trim();
      const baseInput: CodexEntryCreationBaseInput = {
        workId,
        category: selectedCategory,
        name: trimmedEntryName,
        ...(trimmedDescription ? { description: trimmedDescription } : {}),
      };

      setCreating(true);

      try {
        const actionResult = await createEntryAction(
          mapCreateInput ? mapCreateInput(baseInput) : baseInput,
        );
        if (!actionResult.success || !actionResult.data?.entry) {
          const errorCode = actionResult.error?.code;
          if (errorCode === "PLAN_LIMIT_EXCEEDED") {
            addToast("플랜 한도에 도달했습니다.", "error");
          } else {
            addToast(actionResult.error?.message ?? "설정을 생성하지 못했습니다.", "error");
          }
          return null;
        }

        const createdEntry = actionResult.data.entry;
        if (pendingLinks.length > 0) {
          try {
            const linkResults = await Promise.all(
              pendingLinks.map((pendingLink) =>
                createEntryLinkAction({
                  workId,
                  fromEntryId: createdEntry.id,
                  toEntryId: pendingLink.toEntryId,
                  presetKey: pendingLink.presetKey,
                  properties: pendingLink.properties,
                  description: pendingLink.description,
                  startEpisode: pendingLink.startEpisode,
                  endEpisode: pendingLink.endEpisode,
                }),
              ),
            );
            const failedCount = linkResults.filter((result) => !result.success).length;
            if (failedCount > 0) {
              addToast(`관계 ${failedCount}개를 추가하지 못했습니다.`, "error");
            }
          } catch (error) {
            logger.warn(
              `${actionContext}.pending_links_create_failed`,
              { workId, pendingLinksCount: pendingLinks.length },
              error,
            );
            addToast("관계를 추가하지 못했습니다.", "error");
          }
        }

        addToast("설정이 생성되었습니다.", "success");
        await onCreated(createdEntry);
        return createdEntry;
      } catch (error) {
        logger.error(
          `${actionContext}.submit_failed`,
          { workId, category: selectedCategory },
          error,
        );
        addToast("설정 생성 중 오류가 발생했습니다.", "error");
        return null;
      } finally {
        setCreating(false);
      }
    },
    [
      actionContext,
      addToast,
      createEntryAction,
      creating,
      pendingLinks,
      workId,
    ],
  );

  return {
    creating,
    pendingLinks,
    showLinkForm,
    preselectedToEntryId,
    availableEntries,
    resolvedPendingLinks,
    setShowLinkForm,
    setPreselectedToEntryId,
    addAvailableEntry,
    createInlineEntry,
    loadAvailableEntries,
    addPendingLink,
    removePendingLink,
    resetPendingLinkDrafts,
    submitEntryCreation,
  };
}
