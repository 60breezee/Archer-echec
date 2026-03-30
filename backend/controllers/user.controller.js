const User = require("../models/User");
const catchAsync = require("../utils/catchAsync");
const sanitizeUser = require("../utils/sanitizeUser");
const { listGamesForUser } = require("../services/game.service");

const getProfile = catchAsync(async (req, res) => {
  res.status(200).json({
    status: "success",
    user: sanitizeUser(req.user)
  });
});

const updateProfile = catchAsync(async (req, res) => {
  const allowedUpdates = ["avatar", "country", "bio"];

  allowedUpdates.forEach((field) => {
    if (typeof req.body[field] !== "undefined") {
      req.user[field] = req.body[field];
    }
  });

  await req.user.save();

  res.status(200).json({
    status: "success",
    user: sanitizeUser(req.user)
  });
});

const getDashboard = catchAsync(async (req, res) => {
  const recentGames = await listGamesForUser(req.user._id);
  const leaderboard = await User.find()
    .sort({ rating: -1 })
    .limit(10)
    .select("username rating avatar wins losses draws");

  res.status(200).json({
    status: "success",
    profile: sanitizeUser(req.user),
    recentGames,
    leaderboard: leaderboard.map(sanitizeUser)
  });
});

module.exports = {
  getDashboard,
  getProfile,
  updateProfile
};
