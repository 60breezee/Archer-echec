const bcrypt = require("bcryptjs");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const catchAsync = require("../utils/catchAsync");
const sanitizeUser = require("../utils/sanitizeUser");
const { signToken } = require("../services/token.service");
const { validateLogin, validateRegistration } = require("../utils/validation");

// Hash factice : comparer même quand le compte n’existe pas évite de révéler,
// par le temps de réponse, quelles adresses sont inscrites.
let dummyHash = null;
function getDummyHash() {
  if (!dummyHash) {
    dummyHash = bcrypt.hashSync("archer-dummy-password", process.env.NODE_ENV === "test" ? 4 : 12);
  }
  return dummyHash;
}

function sendAuthResponse(user, res, statusCode = 200) {
  res.status(statusCode).json({
    status: "success",
    token: signToken(user._id),
    user: sanitizeUser(user, { self: true })
  });
}

const register = catchAsync(async (req, res, next) => {
  const { username, email, password } = validateRegistration(req.body);

  const existingUser = await User.findOne({ $or: [{ email }, { username }] }).collation({
    locale: "en",
    strength: 2
  });

  if (existingUser) {
    return next(new AppError("Un compte existe déjà avec cet e-mail ou ce nom d’utilisateur.", 409));
  }

  const user = await User.create({ username, email, password });
  sendAuthResponse(user, res, 201);
});

const login = catchAsync(async (req, res, next) => {
  const { email, password } = validateLogin(req.body);
  const user = await User.findOne({ email }).select("+password");

  if (!user) {
    await bcrypt.compare(password, getDummyHash());
    return next(new AppError("Identifiants invalides.", 401));
  }

  if (!(await user.comparePassword(password))) {
    return next(new AppError("Identifiants invalides.", 401));
  }

  user.password = undefined;
  sendAuthResponse(user, res);
});

const me = catchAsync(async (req, res) => {
  res.status(200).json({
    status: "success",
    user: sanitizeUser(req.user, { self: true })
  });
});

module.exports = {
  login,
  me,
  register
};
