function getAllowedOrigins() {
  const origins = (process.env.CLIENT_URLS || process.env.CLIENT_URL || "")
    .split(",")
    .map((origin) => origin.trim().replace(/\/$/, ""))
    .filter(Boolean);

  if (!origins.length) {
    origins.push("http://localhost:5173", "http://127.0.0.1:5173");
  }

  return origins;
}

function assertRequiredEnv() {
  const missing = ["MONGODB_URI", "JWT_SECRET"].filter((key) => !process.env[key]);

  if (missing.length) {
    throw new Error("Variables d’environnement manquantes : " + missing.join(", "));
  }

  if (process.env.NODE_ENV === "production" && process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET doit faire au moins 32 caractères en production.");
  }
}

module.exports = {
  assertRequiredEnv,
  getAllowedOrigins
};
