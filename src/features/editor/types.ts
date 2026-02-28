import type { EpisodeStatus } from "@/core/types/episode";

/**
 * Represents the editor's autosave state machine.
 */
export type EditorSaveState = "idle" | "dirty" | "saving" | "saved" | "error";

/**
 * Represents document formatting settings controlled by the settings dropdown.
 */
export interface EditorDocumentSettings {
  lineHeight: number;
  paragraphSpacing: number;
  textIndent: number;
  smartQuotes: boolean;
  autoIndent: boolean;
  showParagraphMarks: boolean;
}

/**
 * Represents the available font options in the editor toolbar.
 */
export interface EditorFont {
  id: string;
  label: string;
  css: string;
}

/**
 * Editor font presets matching docs/design/revis-editor.jsx.
 */
export const EDITOR_FONTS: EditorFont[] = [
  { id: "noto-sans", label: "본고딕 (기본)", css: "'Noto Sans KR', sans-serif" },
  { id: "noto-serif", label: "본명조", css: "'Noto Serif KR', serif" },
  { id: "nanummyeongjo", label: "나눔명조", css: "'Nanum Myeongjo', serif" },
];

/**
 * Available font sizes in the editor toolbar.
 */
export const EDITOR_FONT_SIZES = [13, 14, 15, 16, 17, 18, 20, 22] as const;

/**
 * Default document settings matching the design mockup.
 */
export const DEFAULT_DOCUMENT_SETTINGS: EditorDocumentSettings = {
  lineHeight: 2.15,
  paragraphSpacing: 0.5,
  textIndent: 0,
  smartQuotes: true,
  autoIndent: false,
  showParagraphMarks: false,
};

/**
 * Episode status display metadata for the editor title bar dropdown.
 * Matches `STATUSES` in docs/design/revis-editor.jsx.
 */
export const EDITOR_STATUS_DISPLAY: Record<
  EpisodeStatus,
  { label: string; color: string }
> = {
  draft: { label: "초안", color: "var(--ink-muted)" },
  reviewing: { label: "퇴고 중", color: "var(--warning)" },
  proofread: { label: "교정 완료", color: "var(--purple)" },
  ready: { label: "발행 준비", color: "var(--success)" },
  published: { label: "발행 완료", color: "var(--info)" },
};

/**
 * Export format definitions for the export dropdown.
 */
export const EXPORT_FORMATS = [
  { id: "txt", label: "텍스트 (.txt)", icon: "FileText", description: "순수 텍스트", active: true },
  { id: "docx", label: "워드 (.docx)", icon: "FileText", description: "서식 포함", active: false },
  { id: "hwp", label: "한글 (.hwp)", icon: "FileText", description: "한컴오피스", active: false },
] as const;

/**
 * Metadata for an episode content version snapshot.
 */
export interface VersionMetadata {
  versionNo: number;
  trigger: string;
  charCount: number;
  charCountWithSpaces: number;
  createdAt: string;
}

/**
 * Version trigger display labels and colors.
 */
export const VERSION_TRIGGER_DISPLAY: Record<
  string,
  { label: string; color: string }
> = {
  manual: { label: "수동", color: "var(--info)" },
  auto: { label: "자동", color: "var(--warning)" },
  status_change: { label: "상태변경", color: "var(--success)" },
  analysis: { label: "분석", color: "var(--purple)" },
};

/**
 * Payload for the autosave PATCH request.
 */
export interface AutosavePayload {
  contentJson: unknown;
  contentText: string;
  writingTimeDeltaSeconds: number;
  clientVersion: number;
}

/**
 * Response shape from the autosave PATCH endpoint.
 */
export interface AutosaveResponse {
  savedAt: string;
  version: number;
}

/**
 * Response shape from the versions GET endpoint.
 */
export interface VersionsListResponse {
  versions: VersionMetadata[];
}

/**
 * Autosave debounce interval in milliseconds.
 */
export const AUTOSAVE_DEBOUNCE_MS = 30_000;

/**
 * localStorage backup interval in milliseconds.
 */
export const LOCAL_BACKUP_INTERVAL_MS = 60_000;

/**
 * Default character target for the progress bar.
 */
export const DEFAULT_CHAR_TARGET = 6_000;
