const User = require("../models/User");
const AppError = require("../utils/AppError");
const catchAsync = require("../utils/catchAsync");
const sanitizeUser = require("../utils/sanitizeUser");
const { signToken } = require("../services/token.service");

function sendAuthResponse(user, res, statusCode = 200) {
  const token = signToken(user._id);

  res.status(statusCode).json({
    status: "success",
    token,
    user: sanitizeUser(user)
  });
}

const register = catchAsync(async (req, res, next) => {
  const { username, email, password } = req.body;

  if (!username || !email || !password) {
    return next(new AppError("Username, email and password are required.", 400));
  }

  const existingUser = await User.findOne({
    $or: [{ email: email.toLowerCase() }, { username }]
  });

  if (existingUser) {
    return next(new AppError("A user with these credentials already exists.", 409));
  }

  const user = await User.create({
    username,
    email,
    password
  });

  sendAuthResponse(user, res, 201);
});

const login = catchAsync(async (req, res, next) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return next(new AppError("Email and password are required.", 400));
  }

  const user = await User.findOne({ email: email.toLowerCase() }).select("+password");

  if (!user || !(await user.comparePassword(password))) {
    return next(new AppError("Invalid credentials.", 401));
  }

  user.password = undefined;
  sendAuthResponse(user, res);
});

const me = catchAsync(async (req, res) => {
  res.status(200).json({
    status: "success",
    user: sanitizeUser(req.user)
  });
});

module.exports = {
  login,
  me,
  register
};
