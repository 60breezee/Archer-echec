const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const authRoutes = require("./routes/auth.routes");
const userRoutes = require("./routes/user.routes");
const gameRoutes = require("./routes/game.routes");
const errorMiddleware = require("./middleware/error.middleware");
const { notFoundMiddleware } = require("./middleware/error.middleware");
const { apiLimiter } = require("./middleware/rateLimit.middleware");
const AppError = require("./utils/AppError");
const logger = require("./utils/logger");
const { getAllowedOrigins } = require("./config/env");

function createApp() {
  const app = express();
  const allowedOrigins = getAllowedOrigins();

  // Render place un proxy devant l’app : nécessaire pour l’IP réelle (rate limit).
  app.set("trust proxy", 1);
  app.disable("x-powered-by");

  app.use(helmet());

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }

        // Origine refusée : 403 explicite (et non plus 500).
        callback(new AppError("Origine non autorisée.", 403));
      },
      credentials: true
    })
  );

  app.use(express.json({ limit: "20kb" }));

  if (process.env.NODE_ENV !== "test") {
    app.use((req, res, next) => {
      const startedAt = process.hrtime.bigint();
      res.on("finish", () => {
        const path = req.originalUrl.split("?")[0];
        if (path === "/api/health") {
          return;
        }
        logger.info("request", {
          method: req.method,
          path,
          status: res.statusCode,
          ms: Number((process.hrtime.bigint() - startedAt) / 1000000n)
        });
      });
      next();
    });
  }

  app.get("/api/health", (req, res) => {
    res.status(200).json({ status: "success", message: "Chess backend is running." });
  });

  app.use("/api", apiLimiter);
  app.use("/api/auth", authRoutes);
  app.use("/api/users", userRoutes);
  app.use("/api/games", gameRoutes);

  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
}

module.exports = createApp();
module.exports.createApp = createApp;
