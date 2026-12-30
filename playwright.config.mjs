import { defineConfig } from "@playwright/test";

try {
  process.loadEnvFile();
} catch {
  // CI may provide the variables directly.
}

const databaseUrl = process.env.TEST_DATABASE_URL ?? "";
if (!new URL(databaseUrl || "postgresql://x/x").pathname.endsWith("_test")) {
  throw new Error("TEST_DATABASE_URL must be set and its database name must end in _test");
}

export default defineConfig({
  testDir: "e2e",
  workers: 1,
  use: { baseURL: "http://localhost:3201" },
  webServer: [
    {
      command: "node e2e/prepare.js && node apps/api/src/server.js",
      url: "http://127.0.0.1:4201/api/health",
      env: {
        NODE_ENV: "test",
        DATABASE_URL: databaseUrl,
        APP_ORIGIN: "http://localhost:3201",
        API_PORT: "4201",
        LOG_LEVEL: "warn",
        IMAGE_DIR: "test-results-images",
      },
    },
    {
      command: "npx next build && npx next start -p 3201",
      cwd: "apps/web",
      url: "http://localhost:3201/login",
      timeout: 180_000,
      env: { API_INTERNAL_URL: "http://127.0.0.1:4201", NEXT_DIST_DIR: ".next-e2e" },
    },
  ],
});
