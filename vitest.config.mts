import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    environment: "node",
    // The database tests share one test database and reset it before each test.
    fileParallelism: false,
    testTimeout: 20_000,
  },
});
