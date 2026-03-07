import path from "node:path";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

const jsdomTestFiles = [
  "src/**/*.test.tsx",
  "tests/**/*.test.tsx",
  "src/**/*.dom.test.ts",
  "tests/**/*.dom.test.ts",
];

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    projects: [
      {
        extends: true,
        test: {
          name: "node",
          environment: "node",
          include: ["src/**/*.test.ts", "tests/**/*.test.ts"],
          exclude: ["src/**/*.dom.test.ts", "tests/**/*.dom.test.ts"],
          exclude: ["src/**/*.dom.test.ts", "tests/**/*.dom.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "jsdom",
          environment: "jsdom",
          setupFiles: ["./vitest.setup.ts"],
          include: jsdomTestFiles,
        },
      },
    ],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
