require("dotenv").config();

const mongoose = require("mongoose");
const createServer = require("./lib/createServer");
const logger = require("./utils/logger");
const { connectDatabase } = require("./config/db");
const { assertRequiredEnv } = require("./config/env");
const { resumeOnlineClocks, stopAllClockTimers } = require("./services/game.service");

async function startServer() {
  assertRequiredEnv();
  await connectDatabase();

  const { server, io } = createServer();
  const resumed = await resumeOnlineClocks();
  const port = process.env.PORT || 5000;

  server.listen(port, "0.0.0.0", () => {
    logger.info("server_started", { port: Number(port), resumedClocks: resumed });
  });

  const shutdown = (signal) => {
    logger.info("shutdown", { signal });
    stopAllClockTimers();
    io.close();
    server.close(() => {
      mongoose.connection.close(false).finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(1), 10000).unref();
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

process.on("unhandledRejection", (reason) => {
  logger.error("unhandled_rejection", { error: reason instanceof Error ? reason.message : String(reason) });
});

startServer().catch((error) => {
  logger.error("startup_failed", { error: error.message });
  process.exit(1);
});
