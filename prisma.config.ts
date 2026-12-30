import { defineConfig } from "prisma/config";

// Prisma 7 does not load .env by itself.
try {
  process.loadEnvFile();
} catch {
  // No .env file: the environment already provides the variables.
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Empty is enough for `prisma generate`; migrate commands need a real URL.
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
