"use client";

import { useState, useRef, useEffect } from "react";
import {
  Bold,
  Italic,
  Underline,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Minus,
  TextQuote,
  ChevronDown,
  Check,
  Type,
  Download,
  Settings,
  FileText,
} from "lucide-react";
import type { Editor } from "@tiptap/react";
import type { EditorDocumentSettings } from "@/features/editor/types";
import {
  EDITOR_FONTS,
  EDITOR_FONT_SIZES,
  EXPORT_FORMATS,
} from "@/features/editor/types";

interface EditorToolbarProps {
  editor: Editor | null;
  fontId: string;
  fontSize: number;
  documentSettings: EditorDocumentSettings;
  onFontChange: (fontId: string) => void;
  onFontSizeChange: (size: number) => void;
  onDocumentSettingsChange: (settings: EditorDocumentSettings) => void;
  onExportTxt: () => void;
}

/** Inline toggle switch for document settings. */
function ToggleSwitch({
  on,
  onClick,
}: {
  on: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="relative h-[18px] w-8 shrink-0 cursor-pointer rounded-full border-none p-0 transition-colors duration-150"
      style={{ backgroundColor: on ? "var(--coral)" : "var(--border)" }}
      role="switch"
      aria-checked={on}
    >
      <div
        className="absolute top-[2px] h-[14px] w-[14px] rounded-full bg-white shadow-sm transition-[left] duration-150"
        style={{ left: on ? 16 : 2 }}
      />
    </button>
  );
}

type DropdownId = "font" | "size" | "settings" | "export" | null;

export function EditorToolbar({
  editor,
  fontId,
  fontSize,
  documentSettings,
  onFontChange,
  onFontSizeChange,
  onDocumentSettingsChange,
  onExportTxt,
}: EditorToolbarProps) {
  const [openDropdown, setOpenDropdown] = useState<DropdownId>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openDropdown) return;

    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setOpenDropdown(null);
      }
    }

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpenDropdown(null);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [openDropdown]);

  const currentFont = EDITOR_FONTS.find((f) => f.id === fontId);
  const currentFontLabel = currentFont?.label.split(" ")[0] ?? "";

  function toggleDropdown(id: DropdownId) {
    setOpenDropdown((prev) => (prev === id ? null : id));
  }

  // Active state class for formatting toggle buttons
  const tbBase =
    "inline-flex h-[26px] min-w-[26px] shrink-0 items-center justify-center rounded-[5px] border-none px-[5px] text-ink-muted transition-colors hover:bg-bg-alt hover:text-ink-light cursor-pointer";
  const tbActive = "bg-coral-light text-coral";

  function tbClass(active: boolean): string {
    return `${tbBase} ${active ? tbActive : ""}`;
  }

  function updateDocSetting<K extends keyof EditorDocumentSettings>(
    key: K,
    value: EditorDocumentSettings[K],
  ) {
    onDocumentSettingsChange({ ...documentSettings, [key]: value });
  }

  return (
    <div
      ref={dropdownRef}
      className="flex shrink-0 flex-wrap items-center gap-0.5 border-b border-border-light bg-surface px-3.5 py-1"
      style={{ minHeight: 34 }}
    >
      {/* ── Font selector ── */}
      <div className="relative">
        <button
          type="button"
          onClick={() => toggleDropdown("font")}
          className={`${tbBase} min-w-[80px] gap-[3px] text-[11px] ${openDropdown === "font" ? tbActive : ""}`}
        >
          <Type size={14} />
          <span className="max-w-[60px] overflow-hidden text-ellipsis whitespace-nowrap text-[10px]">
            {currentFontLabel}
          </span>
          <ChevronDown size={12} />
        </button>
        {openDropdown === "font" && (
          <div className="absolute left-0 top-[calc(100%+4px)] z-[120] min-w-[170px] rounded-[9px] border border-border-light bg-surface p-[3px] shadow-lg">
            {EDITOR_FONTS.map((font) => {
              const isActive = fontId === font.id;
              return (
                <button
                  key={font.id}
                  type="button"
                  onClick={() => {
                    onFontChange(font.id);
                    setOpenDropdown(null);
                  }}
                  className={`flex w-full items-center gap-[7px] rounded-[6px] px-[9px] py-[5px] text-left text-[11.5px] transition-colors hover:bg-bg-alt ${
                    isActive ? "font-semibold text-coral" : "text-ink-light"
                  }`}
                  style={{ fontFamily: font.css }}
                >
                  {font.label}
                  {isActive && <Check size={13} className="ml-auto" />}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Font size selector ── */}
      <div className="relative">
        <button
          type="button"
          onClick={() => toggleDropdown("size")}
          className={`${tbBase} gap-[3px] ${openDropdown === "size" ? tbActive : ""}`}
        >
          <span className="font-mono text-[11px] font-semibold">{fontSize}</span>
          <ChevronDown size={12} />
        </button>
        {openDropdown === "size" && (
          <div className="absolute left-0 top-[calc(100%+4px)] z-[120] min-w-[70px] rounded-[9px] border border-border-light bg-surface p-[3px] shadow-lg">
            {EDITOR_FONT_SIZES.map((size) => {
              const isActive = fontSize === size;
              return (
                <button
                  key={size}
                  type="button"
                  onClick={() => {
                    onFontSizeChange(size);
                    setOpenDropdown(null);
                  }}
                  className={`flex w-full items-center gap-[7px] rounded-[6px] px-[9px] py-[5px] text-left text-[11.5px] transition-colors hover:bg-bg-alt ${
                    isActive ? "font-semibold text-coral" : "text-ink-light"
                  }`}
                >
                  <span className="font-mono text-[11px]">{size}px</span>
                  {isActive && <Check size={13} className="ml-auto" />}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Divider */}
      <div className="mx-1 h-4 w-px shrink-0 bg-border-light" />

      {/* ── Text formatting toggles ── */}
      <button
        type="button"
        className={tbClass(editor?.isActive("bold") ?? false)}
        onClick={() => editor?.chain().focus().toggleBold().run()}
        title="볼드 ⌘B"
        aria-label="볼드"
      >
        <Bold size={14} />
      </button>
      <button
        type="button"
        className={tbClass(editor?.isActive("italic") ?? false)}
        onClick={() => editor?.chain().focus().toggleItalic().run()}
        title="이탤릭 ⌘I"
        aria-label="이탤릭"
      >
        <Italic size={14} />
      </button>
      <button
        type="button"
        className={tbClass(editor?.isActive("underline") ?? false)}
        onClick={() => editor?.chain().focus().toggleUnderline().run()}
        title="밑줄 ⌘U"
        aria-label="밑줄"
      >
        <Underline size={14} />
      </button>
      <button
        type="button"
        className={tbClass(editor?.isActive("strike") ?? false)}
        onClick={() => editor?.chain().focus().toggleStrike().run()}
        title="취소선"
        aria-label="취소선"
      >
        <Strikethrough size={14} />
      </button>

      {/* Divider */}
      <div className="mx-1 h-4 w-px shrink-0 bg-border-light" />

      {/* ── Text alignment toggles ── */}
      <button
        type="button"
        className={tbClass(editor?.isActive({ textAlign: "left" }) ?? false)}
        onClick={() => editor?.chain().focus().setTextAlign("left").run()}
        title="왼쪽 정렬"
        aria-label="왼쪽 정렬"
      >
        <AlignLeft size={14} />
      </button>
      <button
        type="button"
        className={tbClass(editor?.isActive({ textAlign: "center" }) ?? false)}
        onClick={() => editor?.chain().focus().setTextAlign("center").run()}
        title="가운데 정렬"
        aria-label="가운데 정렬"
      >
        <AlignCenter size={14} />
      </button>
      <button
        type="button"
        className={tbClass(editor?.isActive({ textAlign: "right" }) ?? false)}
        onClick={() => editor?.chain().focus().setTextAlign("right").run()}
        title="오른쪽 정렬"
        aria-label="오른쪽 정렬"
      >
        <AlignRight size={14} />
      </button>

      {/* Divider */}
      <div className="mx-1 h-4 w-px shrink-0 bg-border-light" />

      {/* ── Block formatting ── */}
      <button
        type="button"
        className={tbBase}
        onClick={() => editor?.chain().focus().setHorizontalRule().run()}
        title="가로줄"
        aria-label="가로줄"
      >
        <Minus size={14} />
      </button>
      <button
        type="button"
        className={tbClass(editor?.isActive("blockquote") ?? false)}
        onClick={() => editor?.chain().focus().toggleBlockquote().run()}
        title="인용"
        aria-label="인용"
      >
        <TextQuote size={14} />
      </button>

      {/* Spacer pushes settings/export to the right */}
      <div className="flex-1" />

      {/* ── Document settings dropdown ── */}
      <div className="relative">
        <button
          type="button"
          onClick={() => toggleDropdown("settings")}
          className={`${tbBase} gap-[3px] ${openDropdown === "settings" ? tbActive : ""}`}
          title="문서 설정"
        >
          <Settings size={14} />
          <span className="text-[10px]">설정</span>
        </button>
        {openDropdown === "settings" && (
          <div className="absolute right-0 top-[calc(100%+4px)] z-[120] w-[260px] rounded-[10px] border border-border-light bg-surface p-3 shadow-lg">
            <div className="mb-2 text-xs font-semibold">문서 설정</div>

            {/* Line height slider */}
            <div className="flex items-center justify-between py-[5px] text-xs text-ink-light">
              <label className="font-medium">줄 간격</label>
              <div className="flex items-center gap-1.5">
                <input
                  type="range"
                  min="1.5"
                  max="3"
                  step="0.05"
                  value={documentSettings.lineHeight}
                  onChange={(event) =>
                    updateDocSetting("lineHeight", parseFloat(event.target.value))
                  }
                  className="h-[3px] w-[90px] cursor-pointer appearance-none rounded-sm bg-border-light outline-none [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-surface [&::-webkit-slider-thumb]:bg-coral [&::-webkit-slider-thumb]:shadow-sm"
                />
                <span className="min-w-[28px] text-right font-mono text-[10px] font-semibold text-ink-muted">
                  {documentSettings.lineHeight.toFixed(1)}
                </span>
              </div>
            </div>

            {/* Paragraph spacing slider */}
            <div className="flex items-center justify-between py-[5px] text-xs text-ink-light">
              <label className="font-medium">문단 간격</label>
              <div className="flex items-center gap-1.5">
                <input
                  type="range"
                  min="0"
                  max="2"
                  step="0.1"
                  value={documentSettings.paragraphSpacing}
                  onChange={(event) =>
                    updateDocSetting(
                      "paragraphSpacing",
                      parseFloat(event.target.value),
                    )
                  }
                  className="h-[3px] w-[90px] cursor-pointer appearance-none rounded-sm bg-border-light outline-none [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-surface [&::-webkit-slider-thumb]:bg-coral [&::-webkit-slider-thumb]:shadow-sm"
                />
                <span className="min-w-[28px] text-right font-mono text-[10px] font-semibold text-ink-muted">
                  {documentSettings.paragraphSpacing.toFixed(1)}em
                </span>
              </div>
            </div>

            {/* Text indent slider */}
            <div className="flex items-center justify-between py-[5px] text-xs text-ink-light">
              <label className="font-medium">들여쓰기</label>
              <div className="flex items-center gap-1.5">
                <input
                  type="range"
                  min="0"
                  max="40"
                  step="4"
                  value={documentSettings.textIndent}
                  onChange={(event) =>
                    updateDocSetting("textIndent", parseInt(event.target.value, 10))
                  }
                  className="h-[3px] w-[90px] cursor-pointer appearance-none rounded-sm bg-border-light outline-none [&::-webkit-slider-thumb]:h-3 [&::-webkit-slider-thumb]:w-3 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-surface [&::-webkit-slider-thumb]:bg-coral [&::-webkit-slider-thumb]:shadow-sm"
                />
                <span className="min-w-[28px] text-right font-mono text-[10px] font-semibold text-ink-muted">
                  {documentSettings.textIndent}px
                </span>
              </div>
            </div>

            <div className="my-1.5 h-px bg-border-light" />

            {/* Toggle switches */}
            <div className="flex items-center justify-between py-[5px] text-xs text-ink-light">
              <label className="font-medium">스마트 따옴표</label>
              <ToggleSwitch
                on={documentSettings.smartQuotes}
                onClick={() =>
                  updateDocSetting("smartQuotes", !documentSettings.smartQuotes)
                }
              />
            </div>
            <div className="flex items-center justify-between py-[5px] text-xs text-ink-light">
              <label className="font-medium">자동 들여쓰기</label>
              <ToggleSwitch
                on={documentSettings.autoIndent}
                onClick={() =>
                  updateDocSetting("autoIndent", !documentSettings.autoIndent)
                }
              />
            </div>
            <div className="flex items-center justify-between py-[5px] text-xs text-ink-light">
              <label className="font-medium">문단 기호 표시</label>
              <ToggleSwitch
                on={documentSettings.showParagraphMarks}
                onClick={() =>
                  updateDocSetting(
                    "showParagraphMarks",
                    !documentSettings.showParagraphMarks,
                  )
                }
              />
            </div>

            <div className="mt-2 rounded-[6px] bg-bg-alt px-2 py-1.5 text-[10px] leading-relaxed text-ink-muted">
              설정은 모든 회차에 적용돼요.
            </div>
          </div>
        )}
      </div>

      {/* ── Export dropdown ── */}
      <div className="relative">
        <button
          type="button"
          onClick={() => toggleDropdown("export")}
          className={`${tbBase} gap-[3px] ${openDropdown === "export" ? tbActive : ""}`}
          title="내보내기"
        >
          <Download size={14} />
          <span className="text-[10px]">내보내기</span>
        </button>
        {openDropdown === "export" && (
          <div className="absolute right-0 top-[calc(100%+4px)] z-[120] min-w-[180px] rounded-[9px] border border-border-light bg-surface p-[3px] shadow-lg">
            <div className="px-[9px] pb-1.5 pt-1 text-[10px] font-semibold text-ink-muted">
              내보내기 형식
            </div>
            {EXPORT_FORMATS.map((format) => (
              <button
                key={format.id}
                type="button"
                onClick={() => {
                  if (format.active) {
                    onExportTxt();
                    setOpenDropdown(null);
                  }
                }}
                disabled={!format.active}
                className={`flex w-full items-center gap-[7px] rounded-[6px] px-[9px] py-[5px] text-left text-[11.5px] transition-colors ${
                  format.active
                    ? "text-ink-light hover:bg-bg-alt"
                    : "cursor-not-allowed text-ink-muted opacity-50"
                }`}
              >
                <FileText size={14} />
                <div>
                  <div className="font-medium">{format.label}</div>
                  <div className="text-[10px] text-ink-muted">
                    {format.description}
                  </div>
                </div>
                {format.active && (
                  <span
                    className="ml-auto inline-flex items-center rounded-[5px] px-[7px] py-[2px] text-[8px] font-semibold text-success"
                    style={{
                      backgroundColor:
                        "color-mix(in srgb, var(--success) 10%, transparent)",
                    }}
                  >
                    활성
                  </span>
                )}
              </button>
            ))}
            <div className="mt-0.5 border-t border-border-light px-[9px] py-1.5 text-[10px] text-ink-muted">
              TXT는 바로 다운로드돼요.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
