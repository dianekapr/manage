import cookieParser from "cookie-parser";
import express from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { config } from "./config.js";
import { errorHandler, notFound } from "./middleware/errors.js";
import { checkOrigin, requireAuth, requireCsrf } from "./middleware/security.js";
import { authRoutes } from "./modules/auth/auth.routes.js";
import { db } from "./services/db.js";
import { logger } from "./utils/logger.js";

export function createApp() {
  const app = express();
  app.set("trust proxy", config.trustProxy);
  app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === "/api/health" } }));
  app.use(helmet());
  app.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  app.use(checkOrigin);
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());

  app.get("/api/health", async (req, res) => {
    await db.$queryRaw`SELECT 1`;
    res.json({ data: { status: "ok" } });
  });
  app.use("/api/auth", authRoutes());

  // Everything registered below this line requires a session.
  app.use("/api", requireAuth, requireCsrf);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
