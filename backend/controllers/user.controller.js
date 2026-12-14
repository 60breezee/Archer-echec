const User = require("../models/User");
const catchAsync = require("../utils/catchAsync");
const sanitizeUser = require("../utils/sanitizeUser");
const { validateProfileUpdate } = require("../utils/validation");
const { listGamesForUser } = require("../services/game.service");

const getProfile = catchAsync(async (req, res) => {
  res.status(200).json({
    status: "success",
    user: sanitizeUser(req.user, { self: true })
  });
});

const updateProfile = catchAsync(async (req, res) => {
  const updates = validateProfileUpdate(req.body);
  Object.assign(req.user, updates);
  await req.user.save();

  res.status(200).json({
    status: "success",
    user: sanitizeUser(req.user, { self: true })
  });
});

const getDashboard = catchAsync(async (req, res) => {
  const [recentGames, leaderboard, freshUser] = await Promise.all([
    listGamesForUser(req.user._id),
    User.find()
      .sort({ rating: -1, createdAt: 1 })
      .limit(10)
      .select("username rating avatar wins losses draws gamesPlayed"),
    User.findById(req.user._id)
  ]);

  res.status(200).json({
    status: "success",
    profile: sanitizeUser(freshUser || req.user, { self: true }),
    recentGames,
    leaderboard: leaderboard.map((entry) => sanitizeUser(entry))
  });
});

module.exports = {
  getDashboard,
  getProfile,
  updateProfile
};
