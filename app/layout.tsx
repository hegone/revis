import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { NuqsAdapter } from "nuqs/adapters/next/app";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";

/**
 * Load shared app fonts at runtime to avoid Turbopack build failures from the
 * build-time Google font fetch path while keeping the existing CSS variables stable.
 */
const rootFontVariables = {
  "--font-noto-sans-kr": '"Noto Sans KR"',
  "--font-noto-serif-kr": '"Noto Serif KR"',
  "--font-libre-bodoni": '"Libre Bodoni"',
  "--font-jetbrains-mono": '"JetBrains Mono"',
} as CSSProperties;

const rootFontImportCss = `@import url("https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700&family=Libre+Bodoni:wght@400;700&family=Noto+Sans+KR:wght@400;500;700&family=Noto+Serif+KR:wght@400;600;700&display=swap");`;

export const metadata: Metadata = {
  title: "Revis",
  description: "한국 웹소설 작가를 위한 설정 관리 및 집필 보조 SaaS",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <body suppressHydrationWarning className="antialiased" style={rootFontVariables}>
        <style>{rootFontImportCss}</style>
        <NuqsAdapter>
          {children}
        </NuqsAdapter>
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
