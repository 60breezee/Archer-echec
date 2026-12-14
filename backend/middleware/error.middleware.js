const logger = require("../utils/logger");

function normalizeError(err) {
  if (err.isOperational) {
    return { statusCode: err.statusCode, message: err.message };
  }

  if (err.name === "CastError") {
    return { statusCode: 404, message: "Ressource introuvable." };
  }

  if (err.name === "ValidationError") {
    const first = Object.values(err.errors || {})[0];
    return { statusCode: 400, message: first?.message || "Données invalides." };
  }

  if (err.code === 11000) {
    return { statusCode: 409, message: "Un compte existe déjà avec ces identifiants." };
  }

  if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError" || err.name === "NotBeforeError") {
    return { statusCode: 401, message: "Session invalide ou expirée. Reconnecte-toi." };
  }

  if (err.type === "entity.parse.failed") {
    return { statusCode: 400, message: "Corps de requête JSON invalide." };
  }

  if (err.type === "entity.too.large") {
    return { statusCode: 413, message: "Requête trop volumineuse." };
  }

  return { statusCode: 500, message: "Erreur interne du serveur." };
}

function errorMiddleware(err, req, res, next) {
  const { statusCode, message } = normalizeError(err);

  if (statusCode >= 500) {
    logger.error("request_failed", {
      method: req.method,
      path: req.originalUrl,
      error: err.message,
      stack: process.env.NODE_ENV === "production" ? undefined : err.stack
    });
  }

  res.status(statusCode).json({
    status: statusCode >= 500 ? "error" : "fail",
    message
  });
}

function notFoundMiddleware(req, res) {
  res.status(404).json({ status: "fail", message: "Route introuvable." });
}

module.exports = errorMiddleware;
module.exports.notFoundMiddleware = notFoundMiddleware;
module.exports.normalizeError = normalizeError;
