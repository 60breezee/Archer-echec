const { Chess } = require("chess.js");
const Game = require("../models/Game");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const { GAME_MODES, GAME_STATUS, GAME_TERMINATION } = require("../utils/constants");
const { calculateElo } = require("./elo.service");
const { getBestMove } = require("./stockfish.service");

function parseTimeControl(timeControl = {}) {
  const initialMinutes = Number(timeControl.initialMinutes ?? 5);
  const incrementSeconds = Number(timeControl.incrementSeconds ?? 0);

  return {
    initialMs: Math.max(1, initialMinutes) * 60 * 1000,
    incrementMs: Math.max(0, incrementSeconds) * 1000
  };
}

function buildPublicGame(game) {
  return {
    id: game._id,
    mode: game.mode,
    status: game.status,
    isRated: game.isRated,
    whitePlayer: game.whitePlayer,
    blackPlayer: game.blackPlayer,
    aiLevel: game.aiLevel,
    opening: game.opening,
    currentFen: game.currentFen,
    pgn: game.pgn,
    moves: game.moves,
    result: game.result,
    clocks: game.clocks,
    chat: game.chat,
    createdAt: game.createdAt,
    updatedAt: game.updatedAt
  };
}

function getColorFromUser(game, userId) {
  if (!userId) {
    return null;
  }

  if (game.whitePlayer && String(game.whitePlayer._id || game.whitePlayer) === String(userId)) {
    return "w";
  }

  if (game.blackPlayer && String(game.blackPlayer._id || game.blackPlayer) === String(userId)) {
    return "b";
  }

  return null;
}

function computeTermination(chess) {
  if (chess.isCheckmate()) {
    return {
      termination: GAME_TERMINATION.CHECKMATE,
      winner: chess.turn() === "w" ? "black" : "white",
      score: chess.turn() === "w" ? "0-1" : "1-0",
      reason: "Checkmate"
    };
  }

  if (chess.isStalemate()) {
    return {
      termination: GAME_TERMINATION.STALEMATE,
      winner: "draw",
      score: "1/2-1/2",
      reason: "Stalemate"
    };
  }

  if (chess.isThreefoldRepetition()) {
    return {
      termination: GAME_TERMINATION.THREEFOLD,
      winner: "draw",
      score: "1/2-1/2",
      reason: "Threefold repetition"
    };
  }

  if (chess.isInsufficientMaterial()) {
    return {
      termination: GAME_TERMINATION.INSUFFICIENT,
      winner: "draw",
      score: "1/2-1/2",
      reason: "Insufficient material"
    };
  }

  if (chess.isDraw()) {
    return {
      termination: GAME_TERMINATION.DRAW,
      winner: "draw",
      score: "1/2-1/2",
      reason: "Draw"
    };
  }

  return null;
}

async function applyRatedOutcome(game) {
  if (!game.isRated || !game.whitePlayer || !game.blackPlayer) {
    return;
  }

  const whiteUser = await User.findById(game.whitePlayer);
  const blackUser = await User.findById(game.blackPlayer);

  if (!whiteUser || !blackUser) {
    return;
  }

  let whiteScore = 0.5;
  let blackScore = 0.5;

  if (game.result.winner === "white") {
    whiteScore = 1;
    blackScore = 0;
    whiteUser.wins += 1;
    blackUser.losses += 1;
  } else if (game.result.winner === "black") {
    whiteScore = 0;
    blackScore = 1;
    whiteUser.losses += 1;
    blackUser.wins += 1;
  } else {
    whiteUser.draws += 1;
    blackUser.draws += 1;
  }

  const whiteInitialRating = whiteUser.rating;
  const blackInitialRating = blackUser.rating;

  whiteUser.gamesPlayed += 1;
  blackUser.gamesPlayed += 1;
  whiteUser.rating = calculateElo(whiteInitialRating, blackInitialRating, whiteScore);
  blackUser.rating = calculateElo(blackInitialRating, whiteInitialRating, blackScore);

  await Promise.all([whiteUser.save(), blackUser.save()]);
}

async function finalizeGame(game, result) {
  game.status = GAME_STATUS.COMPLETED;
  game.result = result;
  await game.save();
  await applyRatedOutcome(game);
  return Game.findById(game._id).populate("whitePlayer blackPlayer", "username rating avatar");
}

function tickClock(game, actingColor, now = new Date()) {
  if (!game.clocks?.initialMs || game.status !== GAME_STATUS.ONGOING) {
    return null;
  }

  const field = actingColor === "w" ? "whiteRemainingMs" : "blackRemainingMs";
  const lastTickAt = new Date(game.clocks.lastTickAt || now);
  const elapsed = Math.max(0, now.getTime() - lastTickAt.getTime());
  game.clocks[field] -= elapsed;

  if (game.clocks[field] <= 0) {
    game.clocks[field] = 0;
    return actingColor === "w"
      ? {
          winner: "black",
          termination: GAME_TERMINATION.TIMEOUT,
          reason: "White ran out of time",
          score: "0-1"
        }
      : {
          winner: "white",
          termination: GAME_TERMINATION.TIMEOUT,
          reason: "Black ran out of time",
          score: "1-0"
        };
  }

  game.clocks[field] += game.clocks.incrementMs;
  game.clocks.activeColor = actingColor === "w" ? "b" : "w";
  game.clocks.lastTickAt = now;
  return null;
}

async function createGame({
  mode,
  whitePlayer = null,
  blackPlayer = null,
  aiLevel = null,
  isRated = false,
  timeControl
}) {
  const chess = new Chess();
  const clocks = parseTimeControl(timeControl);

  const game = await Game.create({
    mode,
    whitePlayer,
    blackPlayer,
    aiLevel,
    isRated,
    currentFen: chess.fen(),
    clocks: {
      ...clocks,
      whiteRemainingMs: clocks.initialMs,
      blackRemainingMs: clocks.initialMs,
      activeColor: "w",
      lastTickAt: new Date()
    },
    status: GAME_STATUS.ONGOING
  });

  return Game.findById(game._id).populate("whitePlayer blackPlayer", "username rating avatar");
}

async function findGameById(gameId) {
  const game = await Game.findById(gameId).populate("whitePlayer blackPlayer", "username rating avatar");

  if (!game) {
    throw new AppError("Game not found.", 404);
  }

  return game;
}

async function applyMove({ gameId, userId, move }) {
  const game = await findGameById(gameId);

  if (game.status !== GAME_STATUS.ONGOING) {
    throw new AppError("This game is no longer active.", 400);
  }

  const chess = new Chess(game.currentFen);
  const actingColor = chess.turn();
  const playerColor = getColorFromUser(game, userId);

  if (game.mode === GAME_MODES.ONLINE && actingColor !== playerColor) {
    throw new AppError("It is not your turn.", 400);
  }

  if (game.mode === GAME_MODES.AI && playerColor && actingColor !== playerColor) {
    throw new AppError("Wait for the engine move.", 400);
  }

  const timeoutResult = tickClock(game, actingColor, new Date());
  if (timeoutResult) {
    return finalizeGame(game, timeoutResult);
  }

  const playedMove = chess.move({
    from: move.from,
    to: move.to,
    promotion: move.promotion || "q"
  });

  if (!playedMove) {
    throw new AppError("Illegal move.", 400);
  }

  game.currentFen = chess.fen();
  game.pgn = chess.pgn();
  game.moves.push({
    from: playedMove.from,
    to: playedMove.to,
    san: playedMove.san,
    lan: `${playedMove.from}${playedMove.to}${playedMove.promotion || ""}`,
    piece: playedMove.piece,
    color: playedMove.color,
    flags: playedMove.flags,
    promotion: playedMove.promotion || "",
    fenAfter: chess.fen(),
    moveNumber: game.moves.length + 1,
    playedAt: new Date()
  });

  const termination = computeTermination(chess);

  if (termination) {
    return finalizeGame(game, termination);
  }

  await game.save();
  return Game.findById(game._id).populate("whitePlayer blackPlayer", "username rating avatar");
}

async function playAiMove(gameId) {
  const game = await findGameById(gameId);

  if (game.mode !== GAME_MODES.AI) {
    throw new AppError("AI move is only available for AI games.", 400);
  }

  if (game.status !== GAME_STATUS.ONGOING) {
    throw new AppError("This game is no longer active.", 400);
  }

  const chess = new Chess(game.currentFen);
  const activeSideOwner = chess.turn() === "w" ? game.whitePlayer : game.blackPlayer;

  if (activeSideOwner) {
    throw new AppError("It is not the engine turn.", 400);
  }

  const bestMove = await getBestMove({
    fen: chess.fen(),
    level: game.aiLevel || 8
  });

  return applyMove({
    gameId,
    userId: chess.turn() === "w" ? game.whitePlayer : game.blackPlayer,
    move: {
      from: bestMove.slice(0, 2),
      to: bestMove.slice(2, 4),
      promotion: bestMove.slice(4, 5) || "q"
    }
  });
}

async function resignGame({ gameId, userId }) {
  const game = await findGameById(gameId);

  if (game.status !== GAME_STATUS.ONGOING) {
    throw new AppError("This game is no longer active.", 400);
  }

  const playerColor = getColorFromUser(game, userId);

  if (!playerColor && game.mode !== GAME_MODES.LOCAL) {
    throw new AppError("You are not a participant in this game.", 403);
  }

  const result =
    playerColor === "w"
      ? {
          winner: "black",
          termination: GAME_TERMINATION.RESIGNATION,
          reason: "White resigned",
          score: "0-1"
        }
      : {
          winner: "white",
          termination: GAME_TERMINATION.RESIGNATION,
          reason: "Black resigned",
          score: "1-0"
        };

  return finalizeGame(game, result);
}

async function listGamesForUser(userId) {
  const games = await Game.find({
    $or: [{ whitePlayer: userId }, { blackPlayer: userId }]
  })
    .populate("whitePlayer blackPlayer", "username rating avatar")
    .sort({ createdAt: -1 })
    .limit(20);

  return games.map(buildPublicGame);
}

async function addChatMessage({ gameId, userId, message }) {
  const game = await findGameById(gameId);
  const sender = await User.findById(userId);

  if (!sender) {
    throw new AppError("Sender not found.", 404);
  }

  game.chat.push({
    sender: sender._id,
    username: sender.username,
    message: message.trim()
  });

  await game.save();
  return game.chat[game.chat.length - 1];
}

module.exports = {
  addChatMessage,
  applyMove,
  buildPublicGame,
  createGame,
  findGameById,
  listGamesForUser,
  playAiMove,
  resignGame
};
