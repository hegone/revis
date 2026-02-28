"use client";

import { useCallback, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import type { JSONContent } from "@tiptap/react";
import type { Episode } from "@/core/types/episode";
import type { Work } from "@/core/types/work";
import {
  EDITOR_FONTS,
  DEFAULT_DOCUMENT_SETTINGS,
} from "@/features/editor/types";
import { TiptapEditor } from "@/features/editor/ui/components/tiptap-editor";

interface EditorPageContentProps {
  work: Work;
  episode: Episode;
  episodes: Episode[];
}

export function EditorPageContent({
  work,
  episode,
}: EditorPageContentProps) {
  const editorRef = useRef<Editor | null>(null);
  const [fontId] = useState("noto-sans");
  const [fontSize] = useState(16);
  const [align] = useState<"left" | "center" | "right">("left");
  const [documentSettings] = useState(DEFAULT_DOCUMENT_SETTINGS);

  const currentFont =
    EDITOR_FONTS.find((f) => f.id === fontId) ?? EDITOR_FONTS[0];

  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- will be wired to autosave in Task 16
  const handleEditorUpdate = useCallback((_editor: Editor) => {}, []);

  const handleEditorReady = useCallback((editor: Editor) => {
    editorRef.current = editor;
  }, []);

  return (
    <div className="flex h-screen flex-col bg-bg font-sans text-ink">
      {/* Title bar placeholder */}
      <div className="flex h-12 items-center border-b border-border px-4">
        <span className="font-mono text-sm text-ink-muted">
          {episode.episodeNumber}화
        </span>
        <span className="ml-2 text-sm text-ink">
          {episode.title ?? "제목 없음"}
        </span>
        <span className="ml-auto text-xs text-ink-muted">{work.title}</span>
      </div>

      {/* Editor area */}
      <div className="flex flex-1 overflow-hidden">
        <div className="mx-auto w-full max-w-[700px] flex-1 px-8 py-6">
          <TiptapEditor
            initialContent={episode.contentJson as JSONContent | null}
            fontFamily={currentFont.css}
            fontSize={fontSize}
            lineHeight={documentSettings.lineHeight}
            textIndent={documentSettings.textIndent}
            textAlign={align}
            onUpdate={handleEditorUpdate}
            onEditorReady={handleEditorReady}
          />
        </div>
      </div>

      {/* Footer placeholder */}
      <div className="flex h-8 items-center border-t border-border px-4">
        <span className="font-mono text-xs text-ink-muted">
          {episode.charCount.toLocaleString()}자 (공백 미포함)
        </span>
      </div>
    </div>
  );
}
