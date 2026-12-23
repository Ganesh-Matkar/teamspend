import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: ["./tests/setup.ts"],
    fileParallelism: false,
    hookTimeout: 60_000,
    coverage: { include: ["src/**"], exclude: ["src/index.ts", "src/seed.ts"] },
  },
});
