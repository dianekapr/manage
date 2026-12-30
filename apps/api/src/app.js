import cookieParser from "cookie-parser";
import express from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { config } from "./config.js";
import { errorHandler, notFound } from "./middleware/errors.js";
import { checkOrigin, requireAuth, requireCsrf } from "./middleware/security.js";
import { authRoutes } from "./modules/auth/auth.routes.js";
import catalogRoutes from "./modules/catalog/catalog.routes.js";
import dashboardRoutes from "./modules/dashboard/dashboard.routes.js";
import financeRoutes from "./modules/finance/finance.routes.js";
import inventoryRoutes from "./modules/inventory/inventory.routes.js";
import marketRoutes from "./modules/market/market.routes.js";
import ordersRoutes from "./modules/orders/orders.routes.js";
import purchasesRoutes from "./modules/purchases/purchases.routes.js";
import settingsRoutes from "./modules/settings/settings.routes.js";
import sourcingRoutes from "./modules/sourcing/sourcing.routes.js";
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

  app.use("/api/catalog", catalogRoutes);
  app.use("/api/dashboard", dashboardRoutes);
  app.use("/api/finance", financeRoutes);
  app.use("/api/inventory", inventoryRoutes);
  app.use("/api/market", marketRoutes);
  app.use("/api/orders", ordersRoutes);
  app.use("/api/purchases", purchasesRoutes);
  app.use("/api/settings", settingsRoutes);
  app.use("/api/sourcing", sourcingRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
