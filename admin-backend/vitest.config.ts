import { defineConfig } from "vitest/config";

// Only run TypeScript tests under test/; compiled output in dist/ must never be collected.
export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    exclude: ["dist/**", "node_modules/**"],
  },
});
