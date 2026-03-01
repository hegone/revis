"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import Placeholder from "@tiptap/extension-placeholder";
import Typography from "@tiptap/extension-typography";
import type { Editor } from "@tiptap/react";
import type { JSONContent } from "@tiptap/react";
import { memo, useCallback, useEffect, useMemo, useRef } from "react";

interface TiptapEditorProps {
  initialContent: JSONContent | null;
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  textIndent: number;
  paragraphSpacing: number;
  smartQuotes: boolean;
  autoIndent: boolean;
  showParagraphMarks: boolean;
  textAlign: "left" | "center" | "right";
  placeholder?: string;
  onUpdate: (editor: Editor) => void;
  onEditorReady?: (editor: Editor) => void;
}

export const TiptapEditor = memo(function TiptapEditor({
  initialContent,
  fontFamily,
  fontSize,
  lineHeight,
  textIndent,
  paragraphSpacing,
  smartQuotes,
  autoIndent,
  showParagraphMarks,
  textAlign,
  placeholder = "이야기를 시작하세요...",
  onUpdate,
  onEditorReady,
}: TiptapEditorProps) {
  const onUpdateRef = useRef(onUpdate);
  useEffect(() => {
    onUpdateRef.current = onUpdate;
  }, [onUpdate]);

  // Refs for settings that need to be accessed inside ProseMirror handlers
  const smartQuotesRef = useRef(smartQuotes);
  useEffect(() => {
    smartQuotesRef.current = smartQuotes;
  }, [smartQuotes]);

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
      // Intercept quote chars when smart quotes is disabled to prevent
      // the Typography extension from converting them to curly quotes.
      handleTextInput(view, from, to, text) {
        if (!smartQuotesRef.current && (text === '"' || text === "'")) {
          const tr = view.state.tr.insertText(text, from, to);
          view.dispatch(tr);
          return true;
        }
        return false;
      },
    },
    immediatelyRender: false,
  });

  useEffect(() => {
    if (editor && onEditorReady) {
      onEditorReady(editor);
    }
  }, [editor, onEditorReady]);

  // Effective text-indent: only applied when autoIndent is enabled
  const effectiveIndent = autoIndent ? textIndent : 0;

  const editorStyles = useMemo(
    () =>
      ({
        fontFamily,
        fontSize: `${fontSize}px`,
        lineHeight,
        textAlign,
        "--editor-text-indent": effectiveIndent > 0 ? `${effectiveIndent}px` : "0",
        "--editor-paragraph-spacing": `${paragraphSpacing}em`,
      }) as React.CSSProperties,
    [fontFamily, fontSize, lineHeight, textAlign, effectiveIndent, paragraphSpacing],
  );

  return (
    <div
      className={`h-full overflow-y-auto${showParagraphMarks ? " show-paragraph-marks" : ""}`}
      style={editorStyles}
    >
      <EditorContent editor={editor} className="h-full" />
    </div>
  );
});
