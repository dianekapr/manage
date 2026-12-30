import os from "node:os";
import path from "node:path";
import { defineConfig } from "vitest/config";

try {
  process.loadEnvFile();
} catch {
  // CI may provide the variables directly.
}

const testUrl = process.env.TEST_DATABASE_URL ?? "";
// Tests wipe tables, so refuse anything that is not clearly a test database.
if (!new URL(testUrl || "postgresql://x/x").pathname.endsWith("_test")) {
  throw new Error("TEST_DATABASE_URL must be set and its database name must end in _test");
}

export default defineConfig({
  test: {
    include: ["apps/api/test/**/*.test.js"],
    globalSetup: "apps/api/test/global-setup.js",
    fileParallelism: false,
    env: {
      NODE_ENV: "test",
      DATABASE_URL: testUrl,
      APP_ORIGIN: "http://localhost:3200",
      LOG_LEVEL: "silent",
      IMAGE_DIR: path.join(os.tmpdir(), "psm-test-images"),
    },
  },
});
