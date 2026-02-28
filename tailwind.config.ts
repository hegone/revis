import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--bg)",
        foreground: "var(--ink)",
        surface: "var(--surface)",
        coral: {
          DEFAULT: "var(--coral)",
          dark: "var(--coral-dark)",
          light: "var(--coral-light)",
        },
        ink: {
          DEFAULT: "var(--ink)",
          light: "var(--ink-light)",
          muted: "var(--ink-muted)",
        },
        border: "var(--border)",
        "border-light": "var(--border-light)",
        "bg-alt": "var(--bg-alt)",
        error: "var(--error)",
        warning: "var(--warning)",
        success: "var(--success)",
        info: "var(--info)",
        purple: "var(--purple)",
      },
      borderRadius: {
        lg: "var(--radius-lg)",
        md: "var(--radius-md)",
        sm: "var(--radius-sm)",
      },
      boxShadow: {
        sm: "var(--shadow-sm)",
        md: "var(--shadow-md)",
        lg: "var(--shadow-lg)",
      },
      fontFamily: {
        sans: ["var(--font-noto-sans-kr)", "sans-serif"],
        serif: ["var(--font-noto-serif-kr)", "serif"],
        display: ["var(--font-libre-bodoni)", "serif"],
        mono: ["var(--font-jetbrains-mono)", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
