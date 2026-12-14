const AppError = require("./AppError");
const { AI_LEVELS, CHAT_LIMITS, TIME_LIMITS } = require("./constants");

const USERNAME_PATTERN = /^[a-zA-Z0-9_.-]{3,20}$/;
const EMAIL_PATTERN = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/;
const SQUARE_PATTERN = /^[a-h][1-8]$/;
const PROMOTION_PIECES = new Set(["q", "r", "b", "n"]);

function isPlainString(value) {
  return typeof value === "string";
}

function validateRegistration(body = {}) {
  const { username, email, password } = body;

  if (!isPlainString(username) || !isPlainString(email) || !isPlainString(password)) {
    throw new AppError("Nom d’utilisateur, e-mail et mot de passe sont requis.", 400);
  }

  const cleanUsername = username.trim();
  const cleanEmail = email.trim().toLowerCase();

  if (!USERNAME_PATTERN.test(cleanUsername)) {
    throw new AppError(
      "Le nom d’utilisateur doit faire 3 à 20 caractères (lettres, chiffres, _ . -).",
      400
    );
  }

  if (cleanEmail.length > 254 || !EMAIL_PATTERN.test(cleanEmail)) {
    throw new AppError("Adresse e-mail invalide.", 400);
  }

  if (password.length < 8 || password.length > 72) {
    throw new AppError("Le mot de passe doit faire entre 8 et 72 caractères.", 400);
  }

  return { username: cleanUsername, email: cleanEmail, password };
}

function validateLogin(body = {}) {
  const { email, password } = body;

  if (!isPlainString(email) || !isPlainString(password) || !email.trim() || !password) {
    throw new AppError("E-mail et mot de passe sont requis.", 400);
  }

  if (email.length > 254 || password.length > 72) {
    throw new AppError("Identifiants invalides.", 401);
  }

  return { email: email.trim().toLowerCase(), password };
}

function validateProfileUpdate(body = {}) {
  const updates = {};

  if (typeof body.country !== "undefined") {
    if (!isPlainString(body.country) || body.country.trim().length > 56) {
      throw new AppError("Pays invalide (56 caractères max).", 400);
    }
    updates.country = body.country.trim();
  }

  if (typeof body.bio !== "undefined") {
    if (!isPlainString(body.bio) || body.bio.trim().length > 180) {
      throw new AppError("Bio invalide (180 caractères max).", 400);
    }
    updates.bio = body.bio.trim();
  }

  if (typeof body.avatar !== "undefined") {
    if (!isPlainString(body.avatar) || body.avatar.length > 500) {
      throw new AppError("Avatar invalide.", 400);
    }

    const avatar = body.avatar.trim();

    if (avatar) {
      let url;
      try {
        url = new URL(avatar);
      } catch (error) {
        throw new AppError("L’avatar doit être une URL https valide.", 400);
      }

      if (url.protocol !== "https:") {
        throw new AppError("L’avatar doit être une URL https valide.", 400);
      }
    }

    updates.avatar = avatar;
  }

  return updates;
}

function clampInteger(value, { min, max, fallback }) {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return fallback;
  }

  return Math.min(max, Math.max(min, Math.round(number)));
}

function normalizeTimeControl(timeControl = {}) {
  const source = timeControl && typeof timeControl === "object" ? timeControl : {};
  const initialMinutes = clampInteger(source.initialMinutes, {
    min: TIME_LIMITS.MIN_MINUTES,
    max: TIME_LIMITS.MAX_MINUTES,
    fallback: 5
  });
  const incrementSeconds = clampInteger(source.incrementSeconds, {
    min: TIME_LIMITS.MIN_INCREMENT,
    max: TIME_LIMITS.MAX_INCREMENT,
    fallback: 0
  });

  return { initialMinutes, incrementSeconds };
}

function normalizeAiLevel(level) {
  return clampInteger(level, {
    min: AI_LEVELS.MIN,
    max: AI_LEVELS.MAX,
    fallback: AI_LEVELS.DEFAULT
  });
}

function validateMovePayload(move) {
  if (!move || typeof move !== "object") {
    throw new AppError("Coup invalide.", 400);
  }

  const { from, to, promotion } = move;

  if (!isPlainString(from) || !isPlainString(to) || !SQUARE_PATTERN.test(from) || !SQUARE_PATTERN.test(to)) {
    throw new AppError("Coup invalide.", 400);
  }

  if (typeof promotion !== "undefined" && promotion !== null && promotion !== "") {
    if (!isPlainString(promotion) || !PROMOTION_PIECES.has(promotion)) {
      throw new AppError("Pièce de promotion invalide.", 400);
    }
  }

  return { from, to, promotion: promotion || undefined };
}

function validateChatMessage(message) {
  if (!isPlainString(message)) {
    throw new AppError("Message invalide.", 400);
  }

  const clean = message.replace(/[\u0000-\u001f\u007f]/g, " ").trim();

  if (!clean) {
    throw new AppError("Message vide.", 400);
  }

  if (clean.length > CHAT_LIMITS.MAX_LENGTH) {
    throw new AppError("Message trop long (" + CHAT_LIMITS.MAX_LENGTH + " caractères max).", 400);
  }

  return clean;
}

module.exports = {
  normalizeAiLevel,
  normalizeTimeControl,
  validateChatMessage,
  validateLogin,
  validateMovePayload,
  validateProfileUpdate,
  validateRegistration
};
