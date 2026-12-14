const catchAsync = require("../utils/catchAsync");
const AppError = require("../utils/AppError");
const { GAME_MODES } = require("../utils/constants");
const {
  applyMove,
  buildPublicGame,
  createGame,
  getGameState,
  listGamesForUser,
  playAiMove,
  resignGame
} = require("../services/game.service");

const createGameSession = catchAsync(async (req, res, next) => {
  const { mode, aiLevel, timeControl, colorPreference } = req.body || {};

  // Les parties en ligne naissent uniquement du matchmaking (Socket.io).
  if (mode !== GAME_MODES.LOCAL && mode !== GAME_MODES.AI) {
    return next(new AppError("Mode de jeu invalide (local ou ai).", 400));
  }

  if (mode === GAME_MODES.AI && !req.user) {
    return next(new AppError("Connexion requise pour jouer contre l’IA.", 401));
  }

  let whitePlayer = null;
  let blackPlayer = null;

  if (req.user) {
    if (mode === GAME_MODES.AI) {
      const humanIsWhite =
        colorPreference === "random" ? Math.random() < 0.5 : colorPreference !== "black";
      if (humanIsWhite) {
        whitePlayer = req.user._id;
      } else {
        blackPlayer = req.user._id;
      }
    } else {
      whitePlayer = req.user._id;
    }
  }

  const game = await createGame({
    mode,
    aiLevel,
    isRated: false,
    timeControl,
    whitePlayer,
    blackPlayer
  });

  res.status(201).json({ status: "success", game: buildPublicGame(game) });
});

const getGame = catchAsync(async (req, res) => {
  const game = await getGameState(req.params.gameId);
  res.status(200).json({ status: "success", game: buildPublicGame(game) });
});

const movePiece = catchAsync(async (req, res) => {
  const game = await applyMove({
    gameId: req.params.gameId,
    userId: req.user?._id || null,
    move: req.body
  });

  res.status(200).json({ status: "success", game: buildPublicGame(game) });
});

const requestAiMove = catchAsync(async (req, res) => {
  const game = await playAiMove({ gameId: req.params.gameId, userId: req.user._id });
  res.status(200).json({ status: "success", game: buildPublicGame(game) });
});

const resign = catchAsync(async (req, res) => {
  const game = await resignGame({
    gameId: req.params.gameId,
    userId: req.user?._id || null
  });

  res.status(200).json({ status: "success", game: buildPublicGame(game) });
});

const myGames = catchAsync(async (req, res) => {
  const games = await listGamesForUser(req.user._id);
  res.status(200).json({ status: "success", games });
});

module.exports = {
  createGameSession,
  getGame,
  movePiece,
  myGames,
  requestAiMove,
  resign
};
