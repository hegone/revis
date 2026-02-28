"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import Placeholder from "@tiptap/extension-placeholder";
import Typography from "@tiptap/extension-typography";
import type { Editor } from "@tiptap/react";
import type { JSONContent } from "@tiptap/react";
import { useCallback, useEffect, useRef } from "react";

interface TiptapEditorProps {
  initialContent: JSONContent | null;
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  textIndent: number;
  textAlign: "left" | "center" | "right";
  placeholder?: string;
  onUpdate: (editor: Editor) => void;
  onEditorReady?: (editor: Editor) => void;
}

export function TiptapEditor({
  initialContent,
  fontFamily,
  fontSize,
  lineHeight,
  textIndent,
  textAlign,
  placeholder = "이야기를 시작하세요...",
  onUpdate,
  onEditorReady,
}: TiptapEditorProps) {
  const onUpdateRef = useRef(onUpdate);
  useEffect(() => {
    onUpdateRef.current = onUpdate;
  }, [onUpdate]);

  const handleUpdate = useCallback(
    ({ editor: e }: { editor: Editor }) => {
      onUpdateRef.current(e);
    },
    [],
  );

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        // Web novel writing doesn't need code or list blocks
        codeBlock: false,
        code: false,
        bulletList: false,
        orderedList: false,
        listItem: false,
      }),
      Underline,
      TextAlign.configure({
        types: ["paragraph", "heading"],
      }),
      Placeholder.configure({
        placeholder,
      }),
      Typography,
    ],
    content: initialContent ?? undefined,
    onUpdate: handleUpdate,
    editorProps: {
      attributes: {
        class: "editor-prose outline-none",
        spellcheck: "false",
      },
    },
    immediatelyRender: false,
  });

  useEffect(() => {
    if (editor && onEditorReady) {
      onEditorReady(editor);
    }
  }, [editor, onEditorReady]);

  return (
    <div
      className="h-full overflow-y-auto"
      style={{
        fontFamily,
        fontSize: `${fontSize}px`,
        lineHeight,
        textIndent: textIndent > 0 ? `${textIndent}px` : undefined,
        textAlign,
      }}
    >
      <EditorContent editor={editor} className="h-full" />
    </div>
  );
}
