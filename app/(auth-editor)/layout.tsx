import { ToastProvider } from "@/core/ui/toast";

/**
 * Load editor-only fonts at runtime so font switching remains distinct without
 * triggering Turbopack's build-time Google font fetch path.
 */
const editorFontFallbackVariables = {
  "--font-nanum-myeongjo": '"Nanum Myeongjo"',
  "--font-nanum-gothic": '"Nanum Gothic"',
  "--font-gowun-batang": '"Gowun Batang"',
  "--font-gowun-dodum": '"Gowun Dodum"',
  "--font-ibm-plex-sans-kr": '"IBM Plex Sans KR"',
  "--font-gothic-a1": '"Gothic A1"',
  "--font-song-myung": '"Song Myung"',
} as React.CSSProperties;

const editorFontImportCss = `@import url("https://fonts.googleapis.com/css2?family=Gothic+A1:wght@400;500;700&family=Gowun+Batang:wght@400;700&family=Gowun+Dodum&family=IBM+Plex+Sans+KR:wght@400;500;700&family=Nanum+Gothic:wght@400;700&family=Nanum+Myeongjo:wght@400;700&family=Song+Myung&display=swap");`;

export default async function AuthEditorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ToastProvider>
      <style>{editorFontImportCss}</style>
      <div style={editorFontFallbackVariables}>{children}</div>
    </ToastProvider>
  );
}
