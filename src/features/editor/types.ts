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
  smoothScroll: boolean;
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
  // 고딕 (sans-serif)
  { id: "noto-sans", label: "본고딕 (기본)", css: "var(--font-noto-sans-kr), sans-serif" },
  { id: "nanum-gothic", label: "나눔고딕", css: "var(--font-nanum-gothic), sans-serif" },
  { id: "gowun-dodum", label: "고운돋움", css: "var(--font-gowun-dodum), sans-serif" },
  { id: "ibm-plex-sans", label: "IBM Plex Sans", css: "var(--font-ibm-plex-sans-kr), sans-serif" },
  { id: "gothic-a1", label: "Gothic A1", css: "var(--font-gothic-a1), sans-serif" },
  // 명조 (serif)
  { id: "noto-serif", label: "본명조", css: "var(--font-noto-serif-kr), serif" },
  { id: "nanum-myeongjo", label: "나눔명조", css: "var(--font-nanum-myeongjo), serif" },
  { id: "gowun-batang", label: "고운바탕", css: "var(--font-gowun-batang), serif" },
  { id: "song-myung", label: "송명", css: "var(--font-song-myung), serif" },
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
  smoothScroll: true,
};

/**
 * Document layout presets for quick configuration.
 * Only affects the three numeric sliders (lineHeight, paragraphSpacing, textIndent).
 */
export interface DocumentPreset {
  id: string;
  label: string;
  lineHeight: number;
  paragraphSpacing: number;
  textIndent: number;
}

export const DOCUMENT_PRESETS: DocumentPreset[] = [
  { id: "compact", label: "좁게", lineHeight: 1.7, paragraphSpacing: 0.2, textIndent: 0 },
  { id: "default", label: "기본", lineHeight: 2.15, paragraphSpacing: 0.5, textIndent: 0 },
  { id: "spacious", label: "넓게", lineHeight: 2.6, paragraphSpacing: 1.0, textIndent: 0 },
];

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
  autosave: { label: "자동저장", color: "var(--warning)" },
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

// ── Pomodoro Timer ──

/**
 * The current phase in a pomodoro cycle.
 */
export type PomodoroPhase = "work" | "short_break" | "long_break";

/**
 * User-configurable pomodoro durations and cycle length.
 */
export interface PomodoroSettings {
  workMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  sessionsBeforeLongBreak: number;
}

export const DEFAULT_POMODORO_SETTINGS: PomodoroSettings = {
  workMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  sessionsBeforeLongBreak: 4,
};

/**
 * Display metadata for each pomodoro phase.
 */
export const POMODORO_PHASE_DISPLAY: Record<
  PomodoroPhase,
  { label: string; color: string }
> = {
  work: { label: "집중", color: "var(--coral)" },
  short_break: { label: "휴식", color: "var(--success)" },
  long_break: { label: "긴 휴식", color: "var(--info)" },
};
