import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";

try {
  process.loadEnvFile(fileURLToPath(new URL("../../../.env", import.meta.url)));
} catch {
  // Containers pass variables directly.
}

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    DATABASE_URL: z.string().min(1),
    APP_ORIGIN: z.url(),
    API_PORT: z.coerce.number().int().positive().default(4200),
    SESSION_TTL_HOURS: z.coerce.number().positive().default(168),
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),
    LOG_LEVEL: z.string().default("info"),
    IMAGE_DIR: z.string().optional(),
  })
  .refine((env) => env.NODE_ENV !== "production" || env.APP_ORIGIN.startsWith("https://"), {
    path: ["APP_ORIGIN"],
    message: "must use https in production",
  });

const env = schema.parse(process.env);

export const config = {
  env: env.NODE_ENV,
  databaseUrl: env.DATABASE_URL,
  appOrigin: new URL(env.APP_ORIGIN).origin,
  port: env.API_PORT,
  sessionTtlMs: env.SESSION_TTL_HOURS * 60 * 60 * 1000,
  trustProxy: env.TRUST_PROXY,
  logLevel: env.LOG_LEVEL,
  // Always absolute; a relative IMAGE_DIR is resolved from the repository root.
  imageDir: path.resolve(
    fileURLToPath(new URL("../../../", import.meta.url)),
    env.IMAGE_DIR ?? "storage/photocard-images",
  ),
  secureCookies: env.APP_ORIGIN.startsWith("https://"),
};
