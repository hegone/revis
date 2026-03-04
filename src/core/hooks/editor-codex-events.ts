"use client";

import { useEffect, useRef } from "react";
import type { CodexEntry } from "@/core/types/codex";
import type { HighlightEntity } from "@/core/ui/editor/entity-highlight-plugin";

const EDITOR_CODEX_EVENT_NAMES = {
  ensureVisible: "codex-ensure-visible",
  openEntry: "codex-open-entry",
  searchText: "codex-search-text",
  searchFocus: "codex-search-focus",
  episodeTextChanged: "codex-episode-text-changed",
  entitiesLoaded: "codex-entities-loaded",
  entryCreated: "codex-entry-created",
} as const;

export type EditorCodexEventType = keyof typeof EDITOR_CODEX_EVENT_NAMES;

interface EditorCodexEventDetailMap {
  ensureVisible: undefined;
  openEntry: { entryId: string };
  searchText: { text: string };
  searchFocus: undefined;
  episodeTextChanged: { text: string };
  entitiesLoaded: { entities: HighlightEntity[] };
  entryCreated: { entry: CodexEntry };
}

type EventDetailArgs<T extends EditorCodexEventType> =
  EditorCodexEventDetailMap[T] extends undefined ? [] : [EditorCodexEventDetailMap[T]];

function toEventName(type: EditorCodexEventType): string {
  return EDITOR_CODEX_EVENT_NAMES[type];
}

/**
 * Dispatches a typed editor-codex bridge event.
 */
export function dispatchEditorCodexEvent<T extends EditorCodexEventType>(
  type: T,
  ...detailArgs: EventDetailArgs<T>
): void {
  if (typeof window === "undefined") return;

  const detail = detailArgs[0] as EditorCodexEventDetailMap[T] | undefined;
  if (detail === undefined) {
    window.dispatchEvent(new CustomEvent(toEventName(type)));
    return;
  }

  window.dispatchEvent(new CustomEvent(toEventName(type), { detail }));
}

/**
 * Subscribes to one editor-codex bridge event and returns an unsubscribe function.
 */
export function subscribeEditorCodexEvent<T extends EditorCodexEventType>(
  type: T,
  handler: (detail: EditorCodexEventDetailMap[T]) => void,
): () => void {
  if (typeof window === "undefined") return () => undefined;

  const listener: EventListener = (event) => {
    const customEvent = event as CustomEvent<EditorCodexEventDetailMap[T]>;
    handler((customEvent.detail ?? undefined) as EditorCodexEventDetailMap[T]);
  };

  window.addEventListener(toEventName(type), listener);
  return () => window.removeEventListener(toEventName(type), listener);
}

/**
 * React hook wrapper for editor-codex bridge event subscriptions.
 */
export function useEditorCodexEvent<T extends EditorCodexEventType>(
  type: T,
  handler: (detail: EditorCodexEventDetailMap[T]) => void,
): void {
  const handlerRef = useRef(handler);

  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  useEffect(() => {
    return subscribeEditorCodexEvent(type, (detail) => {
      handlerRef.current(detail);
    });
  }, [type]);
}
