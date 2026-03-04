import { ToastProvider } from "@/core/ui/toast";

/**
 * Keep editor font variable names stable without requiring extra Google font downloads
 * during `next build` for this route group.
 */
const editorFontFallbackVariables = {
  "--font-nanum-myeongjo": "var(--font-noto-serif-kr)",
  "--font-nanum-gothic": "var(--font-noto-sans-kr)",
  "--font-gowun-batang": "var(--font-noto-serif-kr)",
  "--font-gowun-dodum": "var(--font-noto-sans-kr)",
  "--font-ibm-plex-sans-kr": "var(--font-noto-sans-kr)",
  "--font-gothic-a1": "var(--font-noto-sans-kr)",
  "--font-song-myung": "var(--font-noto-serif-kr)",
} as React.CSSProperties;

export default async function AuthEditorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ToastProvider>
      <div style={editorFontFallbackVariables}>{children}</div>
    </ToastProvider>
  );
}
