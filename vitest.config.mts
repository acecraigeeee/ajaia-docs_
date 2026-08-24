import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";

export default defineConfig({
  plugins: [react()],
  test: {
    projects: [
      {
        // Server-side logic and SQL: plain Node, no DOM.
        plugins: [],
        resolve: { alias: { "@": path.resolve(__dirname, "src") } },
        test: { name: "node", environment: "node", include: ["tests/**/*.test.ts"] },
      },
      {
        // React components mounted for real and driven with user events.
        plugins: [react()],
        resolve: { alias: { "@": path.resolve(__dirname, "src") } },
        test: {
          name: "components",
          environment: "jsdom",
          include: ["tests/**/*.test.tsx"],
          setupFiles: ["./tests/setup.ts"],
        },
      },
    ],
  },
});
