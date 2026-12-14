import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    testTimeout: 20_000,
    // Integration tests share one database; running files one at a time keeps them independent.
    fileParallelism: false,
    environment: "node",
    // PLAN P3 exit criterion: battery-math stays at or above 90%.
    coverage: {
      include: ["src/lib/battery-math/**/*.ts"],
      thresholds: { statements: 90, branches: 90, functions: 90, lines: 90 },
    },
  },
});
