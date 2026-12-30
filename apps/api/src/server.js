import { createApp } from "./app.js";
import { config } from "./config.js";
import { db } from "./services/db.js";
import { logger } from "./utils/logger.js";

const server = createApp().listen(config.port, () => {
  logger.info(`API listening on port ${config.port}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    server.close(async () => {
      await db.$disconnect();
      process.exit(0);
    });
  });
}
