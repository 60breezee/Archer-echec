const { rateLimit } = require("express-rate-limit");

const disabled = process.env.NODE_ENV === "test" && process.env.RATE_LIMIT_IN_TESTS !== "1";

function limiter(options) {
  if (disabled) {
    return (req, res, next) => next();
  }

  return rateLimit({
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { status: "fail", message: "Trop de requêtes, réessaie dans quelques minutes." },
    ...options
  });
}

// Connexion / inscription : anti force brute.
const authLimiter = limiter({ windowMs: 15 * 60 * 1000, limit: 20, skipSuccessfulRequests: true });
// API générale : garde-fou large.
const apiLimiter = limiter({ windowMs: 60 * 1000, limit: 300 });

module.exports = {
  apiLimiter,
  authLimiter
};
