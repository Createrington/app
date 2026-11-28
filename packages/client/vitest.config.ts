import { availableParallelism } from "node:os";
import path from "node:path";
import { defineConfig } from "vitest/config";

const MOST_WORKERS = 10;
const DOM_TEST_TIMEOUT_MS = 15_000;

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify("0.0.0-test"),
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@createrington/shared": path.resolve(__dirname, "../shared/src"),
    },
  },
  test: {
    maxWorkers: Math.max(1, Math.min(MOST_WORKERS, availableParallelism() - 1)),
    projects: [
      {
        extends: true,
        test: {
          name: "dom",
          environment: "jsdom",
          include: ["src/**/*.test.tsx"],
          setupFiles: ["./src/test/dom.ts"],
          testTimeout: DOM_TEST_TIMEOUT_MS,
        },
      },
      {
        extends: true,
        test: {
          name: "logic",
          environment: "node",
          include: ["src/**/*.test.ts"],
        },
      },
    ],
  },
});
