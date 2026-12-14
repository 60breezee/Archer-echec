const User = require("../models/User");
const AppError = require("../utils/AppError");
const catchAsync = require("../utils/catchAsync");
const { verifyToken } = require("../services/token.service");

function extractBearer(req) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }

  return authHeader.slice(7).trim() || null;
}

async function resolveUser(token) {
  const decoded = verifyToken(token);
  return User.findById(decoded.id);
}

const protect = catchAsync(async (req, res, next) => {
  const token = extractBearer(req);

  if (!token) {
    return next(new AppError("Connexion requise.", 401));
  }

  const user = await resolveUser(token);

  if (!user) {
    return next(new AppError("Ce compte n’existe plus.", 401));
  }

  req.user = user;
  next();
});

// Authentification facultative : un jeton absent ou invalide = visiteur anonyme.
const optionalProtect = catchAsync(async (req, res, next) => {
  const token = extractBearer(req);

  if (!token) {
    return next();
  }

  try {
    const user = await resolveUser(token);
    if (user) {
      req.user = user;
    }
  } catch (error) {
    // Jeton expiré ou falsifié : on continue en anonyme.
  }

  next();
});

module.exports = {
  optionalProtect,
  protect,
  resolveUser
};
