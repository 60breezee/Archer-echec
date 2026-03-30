const catchAsync = require("../utils/catchAsync");
const AppError = require("../utils/AppError");
const { GAME_MODES } = require("../utils/constants");
const {
  applyMove,
  buildPublicGame,
  createGame,
  findGameById,
  listGamesForUser,
  playAiMove,
  resignGame
} = require("../services/game.service");

const createGameSession = catchAsync(async (req, res, next) => {
  const { mode, aiLevel, timeControl, colorPreference, rated } = req.body;

  if (!mode || !Object.values(GAME_MODES).includes(mode)) {
    return next(new AppError("A valid game mode is required.", 400));
  }

  const assignWhiteToUser = colorPreference !== "black";
  let whitePlayer = null;
  let blackPlayer = null;

  if (req.user) {
    if (mode === GAME_MODES.AI) {
      if (assignWhiteToUser) {
        whitePlayer = req.user._id;
      } else {
        blackPlayer = req.user._id;
      }
    } else if (mode === GAME_MODES.LOCAL) {
      whitePlayer = req.user._id;
    }
  }

  const game = await createGame({
    mode,
    aiLevel: mode === GAME_MODES.AI ? Number(aiLevel || 8) : null,
    isRated: Boolean(rated && mode === GAME_MODES.ONLINE),
    timeControl,
    whitePlayer,
    blackPlayer
  });

  res.status(201).json({
    status: "success",
    game: buildPublicGame(game)
  });
});

const getGame = catchAsync(async (req, res) => {
  const game = await findGameById(req.params.gameId);

  res.status(200).json({
    status: "success",
    game: buildPublicGame(game)
  });
});

const movePiece = catchAsync(async (req, res) => {
  const game = await applyMove({
    gameId: req.params.gameId,
    userId: req.user?._id || null,
    move: req.body
  });

  res.status(200).json({
    status: "success",
    game: buildPublicGame(game)
  });
});

const requestAiMove = catchAsync(async (req, res) => {
  const game = await playAiMove(req.params.gameId);

  res.status(200).json({
    status: "success",
    game: buildPublicGame(game)
  });
});

const resign = catchAsync(async (req, res) => {
  const game = await resignGame({
    gameId: req.params.gameId,
    userId: req.user?._id || null
  });

  res.status(200).json({
    status: "success",
    game: buildPublicGame(game)
  });
});

const myGames = catchAsync(async (req, res) => {
  const games = await listGamesForUser(req.user._id);

  res.status(200).json({
    status: "success",
    games
  });
});

module.exports = {
  createGameSession,
  getGame,
  movePiece,
  myGames,
  requestAiMove,
  resign
};
