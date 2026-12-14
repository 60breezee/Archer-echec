const { EventEmitter } = require("events");
const { Chess } = require("chess.js");
const Game = require("../models/Game");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const logger = require("../utils/logger");
const {
  CHAT_LIMITS,
  GAME_MODES,
  GAME_STATUS,
  GAME_TERMINATION
} = require("../utils/constants");
const {
  normalizeAiLevel,
  normalizeTimeControl,
  validateChatMessage,
  validateMovePayload
} = require("../utils/validation");
const { calculateElo } = require("./elo.service");
const { getBestMove } = require("./stockfish.service");

const PLAYER_FIELDS = "username rating avatar";

// Diffuse les fins de partie déclenchées côté serveur (chute du drapeau).
const gameEvents = new EventEmitter();

/* ------------------------------------------------------------------ */
/* Verrou par partie : sérialise les écritures (coups, abandon, temps) */
/* pour éviter les courses entre deux requêtes simultanées.            */
/* ------------------------------------------------------------------ */
const locks = new Map();

async function withGameLock(gameId, task) {
  const key = String(gameId);
  const previous = locks.get(key) || Promise.resolve();
  let release;
  const current = new Promise((resolve) => {
    release = resolve;
  });
  const chained = previous.then(() => current);
  locks.set(key, chained);

  await previous;

  try {
    return await task();
  } finally {
    release();
    if (locks.get(key) === chained) {
      locks.delete(key);
    }
  }
}

function idOf(value) {
  if (!value) {
    return null;
  }

  return String(value._id || value);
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
    serverNow: new Date(),
    chat: game.chat,
    createdAt: game.createdAt,
    updatedAt: game.updatedAt
  };
}

function getColorFromUser(game, userId) {
  if (!userId) {
    return null;
  }

  if (idOf(game.whitePlayer) === String(userId)) {
    return "w";
  }

  if (idOf(game.blackPlayer) === String(userId)) {
    return "b";
  }

  return null;
}

function isParticipant(game, userId) {
  return Boolean(getColorFromUser(game, userId));
}

// Rejoue la partie depuis le début : indispensable pour que chess.js
// connaisse l’historique (triple répétition) et pas seulement la FEN.
function rebuildChess(game) {
  const chess = new Chess();

  for (const move of game.moves || []) {
    try {
      chess.move(move.lan ? { from: move.lan.slice(0, 2), to: move.lan.slice(2, 4), promotion: move.lan[4] } : move.san);
    } catch (error) {
      logger.warn("history_replay_failed", { gameId: String(game._id) });
      return new Chess(game.currentFen);
    }
  }

  if (chess.fen() !== game.currentFen) {
    return new Chess(game.currentFen);
  }

  return chess;
}

// Peut-on encore mater avec ce matériel ? (règle FIDE 6.9 sur le temps)
function hasMatingMaterial(chess, color) {
  const pieces = chess
    .board()
    .flat()
    .filter((square) => square && square.color === color && square.type !== "k");

  if (!pieces.length) {
    return false;
  }

  if (pieces.length === 1 && (pieces[0].type === "n" || pieces[0].type === "b")) {
    return false;
  }

  return true;
}

function computeTermination(chess) {
  if (chess.isCheckmate()) {
    return {
      termination: GAME_TERMINATION.CHECKMATE,
      winner: chess.turn() === "w" ? "black" : "white",
      score: chess.turn() === "w" ? "0-1" : "1-0",
      reason: chess.turn() === "w" ? "Échec et mat — les noirs gagnent" : "Échec et mat — les blancs gagnent"
    };
  }

  const draw = (termination, reason) => ({ termination, winner: "draw", score: "1/2-1/2", reason });

  if (chess.isStalemate()) {
    return draw(GAME_TERMINATION.STALEMATE, "Pat");
  }

  if (chess.isInsufficientMaterial()) {
    return draw(GAME_TERMINATION.INSUFFICIENT, "Matériel insuffisant");
  }

  if (chess.isThreefoldRepetition()) {
    return draw(GAME_TERMINATION.THREEFOLD, "Triple répétition");
  }

  if (chess.isDrawByFiftyMoves()) {
    return draw(GAME_TERMINATION.FIFTY_MOVES, "Règle des 50 coups");
  }

  return null;
}

function timeoutResult(chess, flaggedColor) {
  const opponent = flaggedColor === "w" ? "b" : "w";

  if (!hasMatingMaterial(chess, opponent)) {
    return {
      winner: "draw",
      termination: GAME_TERMINATION.TIMEOUT_VS_INSUFFICIENT,
      reason: "Temps écoulé, mais l’adversaire ne peut plus mater",
      score: "1/2-1/2"
    };
  }

  return flaggedColor === "w"
    ? { winner: "black", termination: GAME_TERMINATION.TIMEOUT, reason: "Temps écoulé pour les blancs", score: "0-1" }
    : { winner: "white", termination: GAME_TERMINATION.TIMEOUT, reason: "Temps écoulé pour les noirs", score: "1-0" };
}

async function applyRatedOutcome(game) {
  if (!game.isRated || !game.whitePlayer || !game.blackPlayer) {
    return null;
  }

  const [whiteUser, blackUser] = await Promise.all([
    User.findById(idOf(game.whitePlayer)),
    User.findById(idOf(game.blackPlayer))
  ]);

  if (!whiteUser || !blackUser) {
    return null;
  }

  const winner = game.result.winner;
  const whiteScore = winner === "white" ? 1 : winner === "black" ? 0 : 0.5;
  const blackScore = 1 - whiteScore;

  const whiteNext = calculateElo(whiteUser.rating, blackUser.rating, whiteScore, whiteUser.gamesPlayed);
  const blackNext = calculateElo(blackUser.rating, whiteUser.rating, blackScore, blackUser.gamesPlayed);
  const whiteDelta = whiteNext - whiteUser.rating;
  const blackDelta = blackNext - blackUser.rating;

  const counters = (score) => ({
    gamesPlayed: 1,
    wins: score === 1 ? 1 : 0,
    losses: score === 0 ? 1 : 0,
    draws: score === 0.5 ? 1 : 0,
    rating: 0
  });

  const whiteInc = { ...counters(whiteScore), rating: whiteDelta };
  const blackInc = { ...counters(blackScore), rating: blackDelta };

  // $inc atomique : pas d’écrasement si le joueur termine deux parties en même temps.
  await Promise.all([
    User.updateOne({ _id: whiteUser._id }, { $inc: whiteInc }),
    User.updateOne({ _id: blackUser._id }, { $inc: blackInc })
  ]);

  return { white: whiteDelta, black: blackDelta };
}

async function populate(gameId) {
  return Game.findById(gameId).populate("whitePlayer blackPlayer", PLAYER_FIELDS);
}

// À appeler uniquement sous verrou.
async function finalizeGame(game, result) {
  const plain = game.toObject({ depopulate: true });
  const updated = await Game.findOneAndUpdate(
    { _id: game._id, status: GAME_STATUS.ONGOING },
    {
      $set: {
        status: GAME_STATUS.COMPLETED,
        result,
        clocks: plain.clocks,
        currentFen: plain.currentFen,
        pgn: plain.pgn,
        moves: plain.moves
      }
    },
    { returnDocument: "after" }
  );

  if (!updated) {
    // Déjà terminée par une autre action : on renvoie l’état réel.
    return populate(game._id);
  }

  clearClockTimer(game._id);

  try {
    const ratingChange = await applyRatedOutcome(updated);
    if (ratingChange) {
      await Game.updateOne({ _id: updated._id }, { $set: { "result.ratingChange": ratingChange } });
    }
  } catch (error) {
    logger.error("rating_update_failed", { gameId: String(game._id), error: error.message });
  }

  return populate(game._id);
}

/* --------------------------- Horloges --------------------------- */

function remainingFor(game, color, now = Date.now()) {
  const field = color === "w" ? "whiteRemainingMs" : "blackRemainingMs";
  const base = game.clocks[field];

  if (game.status !== GAME_STATUS.ONGOING || game.clocks.activeColor !== color) {
    return base;
  }

  const lastTickAt = new Date(game.clocks.lastTickAt || now).getTime();
  return base - Math.max(0, now - lastTickAt);
}

// Décompte le temps du joueur au trait. Renvoie la couleur tombée, sinon null.
function tickClock(game, actingColor, now = new Date()) {
  if (!game.clocks?.initialMs || game.status !== GAME_STATUS.ONGOING) {
    return null;
  }

  const field = actingColor === "w" ? "whiteRemainingMs" : "blackRemainingMs";
  const remaining = remainingFor(game, actingColor, now.getTime());

  if (remaining <= 0) {
    game.clocks[field] = 0;
    game.clocks.lastTickAt = now;
    return actingColor;
  }

  game.clocks[field] = remaining + game.clocks.incrementMs;
  game.clocks.activeColor = actingColor === "w" ? "b" : "w";
  game.clocks.lastTickAt = now;
  return null;
}

const clockTimers = new Map();

function clearClockTimer(gameId) {
  const key = String(gameId);
  const timer = clockTimers.get(key);
  if (timer) {
    clearTimeout(timer);
    clockTimers.delete(key);
  }
}

// Seules les parties en ligne ont une horloge arbitrée par le serveur en continu :
// si un joueur part, son drapeau tombe quand même.
function scheduleClockTimer(game) {
  clearClockTimer(game._id);

  if (game.mode !== GAME_MODES.ONLINE || game.status !== GAME_STATUS.ONGOING || !game.clocks?.initialMs) {
    return;
  }

  const remaining = remainingFor(game, game.clocks.activeColor);
  const delay = Math.min(Math.max(0, remaining) + 50, 2 ** 31 - 1);
  const timer = setTimeout(() => {
    clockTimers.delete(String(game._id));
    enforceTimeout(game._id)
      .then((finished) => {
        if (finished) {
          gameEvents.emit("game:finished", finished);
        }
      })
      .catch((error) => logger.error("clock_enforce_failed", { gameId: String(game._id), error: error.message }));
  }, delay);

  if (typeof timer.unref === "function") {
    timer.unref();
  }

  clockTimers.set(String(game._id), timer);
}

// Termine la partie si le joueur au trait n’a plus de temps. Renvoie la partie finie ou null.
async function enforceTimeout(gameId) {
  return withGameLock(gameId, async () => {
    const game = await populate(gameId);

    if (!game || game.status !== GAME_STATUS.ONGOING || !game.clocks?.initialMs) {
      return null;
    }

    const color = game.clocks.activeColor;
    if (remainingFor(game, color) > 0) {
      scheduleClockTimer(game);
      return null;
    }

    game.clocks[color === "w" ? "whiteRemainingMs" : "blackRemainingMs"] = 0;
    game.clocks.lastTickAt = new Date();
    return finalizeGame(game, timeoutResult(rebuildChess(game), color));
  });
}

/* --------------------------- Parties --------------------------- */

async function createGame({
  mode,
  whitePlayer = null,
  blackPlayer = null,
  aiLevel = null,
  isRated = false,
  timeControl
}) {
  const chess = new Chess();
  const { initialMinutes, incrementSeconds } = normalizeTimeControl(timeControl);
  const initialMs = initialMinutes * 60 * 1000;

  const game = await Game.create({
    mode,
    whitePlayer,
    blackPlayer,
    aiLevel: mode === GAME_MODES.AI ? normalizeAiLevel(aiLevel) : null,
    isRated: Boolean(isRated && mode === GAME_MODES.ONLINE),
    currentFen: chess.fen(),
    clocks: {
      initialMs,
      incrementMs: incrementSeconds * 1000,
      whiteRemainingMs: initialMs,
      blackRemainingMs: initialMs,
      activeColor: "w",
      lastTickAt: new Date()
    },
    status: GAME_STATUS.ONGOING
  });

  scheduleClockTimer(game);
  return populate(game._id);
}

async function findGameById(gameId) {
  const game = await populate(gameId);

  if (!game) {
    throw new AppError("Partie introuvable.", 404);
  }

  return game;
}

// Lecture : si le drapeau est tombé entre-temps, on le constate avant de répondre.
async function getGameState(gameId) {
  const game = await findGameById(gameId);

  if (game.status === GAME_STATUS.ONGOING && game.clocks?.initialMs) {
    if (remainingFor(game, game.clocks.activeColor) <= 0) {
      const finished = await enforceTimeout(game._id);
      if (finished) {
        gameEvents.emit("game:finished", finished);
        return finished;
      }
    }
  }

  return game;
}

function assertCanMove(game, { actingColor, userId, actor }) {
  if (game.mode === GAME_MODES.ONLINE) {
    const playerColor = getColorFromUser(game, userId);

    if (!playerColor) {
      throw new AppError("Tu ne participes pas à cette partie.", 403);
    }

    if (actingColor !== playerColor) {
      throw new AppError("Ce n’est pas ton tour.", 409);
    }

    return;
  }

  if (game.mode === GAME_MODES.AI) {
    const engineColor = game.whitePlayer ? "b" : "w";

    if (actingColor === engineColor) {
      if (actor !== "engine") {
        throw new AppError("Attends le coup de l’IA.", 409);
      }
      return;
    }

    const ownerId = idOf(game.whitePlayer) || idOf(game.blackPlayer);
    if (!userId || String(userId) !== ownerId) {
      throw new AppError("Tu ne participes pas à cette partie.", 403);
    }

    return;
  }

  // Local : une partie créée par un joueur connecté lui appartient.
  const ownerId = idOf(game.whitePlayer);
  if (ownerId && String(userId) !== ownerId) {
    throw new AppError("Tu ne participes pas à cette partie.", 403);
  }
}

async function applyMove({ gameId, userId, move, actor = "player" }) {
  const cleanMove = validateMovePayload(move);

  const finished = await withGameLock(gameId, async () => {
    const game = await findGameById(gameId);

    if (game.status !== GAME_STATUS.ONGOING) {
      throw new AppError("Cette partie est terminée.", 409);
    }

    const chess = rebuildChess(game);
    const actingColor = chess.turn();

    assertCanMove(game, { actingColor, userId, actor });

    const flagged = tickClock(game, actingColor, new Date());
    if (flagged) {
      return { game: await finalizeGame(game, timeoutResult(chess, flagged)), ended: true };
    }

    const piece = chess.get(cleanMove.from);
    const isPromotion =
      piece?.type === "p" &&
      ((piece.color === "w" && cleanMove.to[1] === "8") || (piece.color === "b" && cleanMove.to[1] === "1"));

    let playedMove;
    try {
      playedMove = chess.move({
        from: cleanMove.from,
        to: cleanMove.to,
        ...(isPromotion ? { promotion: cleanMove.promotion || "q" } : {})
      });
    } catch (error) {
      throw new AppError("Coup illégal.", 400);
    }

    game.currentFen = chess.fen();
    game.pgn = chess.pgn();
    game.moves.push({
      from: playedMove.from,
      to: playedMove.to,
      san: playedMove.san,
      lan: playedMove.from + playedMove.to + (playedMove.promotion || ""),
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
      return { game: await finalizeGame(game, termination), ended: true };
    }

    await game.save();
    const saved = await populate(game._id);
    scheduleClockTimer(saved);
    return { game: saved, ended: false };
  });

  return finished.game;
}

const aiInFlight = new Set();

async function playAiMove({ gameId, userId }) {
  const game = await findGameById(gameId);

  if (game.mode !== GAME_MODES.AI) {
    throw new AppError("Le coup de l’IA n’existe qu’en partie contre l’IA.", 400);
  }

  const ownerId = idOf(game.whitePlayer) || idOf(game.blackPlayer);
  if (!userId || String(userId) !== ownerId) {
    throw new AppError("Tu ne participes pas à cette partie.", 403);
  }

  if (game.status !== GAME_STATUS.ONGOING) {
    throw new AppError("Cette partie est terminée.", 409);
  }

  const chess = rebuildChess(game);
  const engineColor = game.whitePlayer ? "b" : "w";

  if (chess.turn() !== engineColor) {
    throw new AppError("Ce n’est pas le tour de l’IA.", 409);
  }

  const key = String(game._id);
  if (aiInFlight.has(key)) {
    throw new AppError("L’IA réfléchit déjà.", 409);
  }

  aiInFlight.add(key);
  try {
    const bestMove = await getBestMove({ fen: chess.fen(), level: game.aiLevel });

    return await applyMove({
      gameId,
      userId: null,
      actor: "engine",
      move: {
        from: bestMove.slice(0, 2),
        to: bestMove.slice(2, 4),
        promotion: bestMove.slice(4, 5) || undefined
      }
    });
  } finally {
    aiInFlight.delete(key);
  }
}

async function resignGame({ gameId, userId }) {
  return withGameLock(gameId, async () => {
    const game = await findGameById(gameId);

    if (game.status !== GAME_STATUS.ONGOING) {
      throw new AppError("Cette partie est terminée.", 409);
    }

    let resigningColor;

    if (game.mode === GAME_MODES.LOCAL) {
      const ownerId = idOf(game.whitePlayer);
      if (ownerId && String(userId) !== ownerId) {
        throw new AppError("Tu ne participes pas à cette partie.", 403);
      }
      // En local, c’est le camp au trait qui abandonne.
      resigningColor = rebuildChess(game).turn();
    } else {
      resigningColor = getColorFromUser(game, userId);
      if (!resigningColor) {
        throw new AppError("Tu ne participes pas à cette partie.", 403);
      }
    }

    // Le temps écoulé jusqu’à l’abandon est décompté.
    if (game.clocks?.initialMs && game.clocks.activeColor) {
      const field = game.clocks.activeColor === "w" ? "whiteRemainingMs" : "blackRemainingMs";
      game.clocks[field] = Math.max(0, remainingFor(game, game.clocks.activeColor));
      game.clocks.lastTickAt = new Date();
    }

    const result =
      resigningColor === "w"
        ? { winner: "black", termination: GAME_TERMINATION.RESIGNATION, reason: "Les blancs abandonnent", score: "0-1" }
        : { winner: "white", termination: GAME_TERMINATION.RESIGNATION, reason: "Les noirs abandonnent", score: "1-0" };

    return finalizeGame(game, result);
  });
}

async function listGamesForUser(userId) {
  const games = await Game.find({
    $or: [{ whitePlayer: userId }, { blackPlayer: userId }]
  })
    .select("-chat -moves.fenAfter")
    .populate("whitePlayer blackPlayer", PLAYER_FIELDS)
    .sort({ createdAt: -1 })
    .limit(20);

  return games.map(buildPublicGame);
}

async function addChatMessage({ gameId, userId, message }) {
  const cleanMessage = validateChatMessage(message);

  return withGameLock(gameId, async () => {
    const game = await findGameById(gameId);

    if (game.mode !== GAME_MODES.ONLINE) {
      throw new AppError("Le chat est réservé aux parties en ligne.", 400);
    }

    if (!isParticipant(game, userId)) {
      throw new AppError("Seuls les joueurs peuvent écrire dans ce chat.", 403);
    }

    if (game.chat.length >= CHAT_LIMITS.MAX_MESSAGES_PER_GAME) {
      throw new AppError("Limite de messages atteinte pour cette partie.", 429);
    }

    const sender = await User.findById(userId).select("username");

    if (!sender) {
      throw new AppError("Expéditeur introuvable.", 404);
    }

    const entry = {
      sender: sender._id,
      username: sender.username,
      message: cleanMessage,
      createdAt: new Date()
    };

    await Game.updateOne({ _id: game._id }, { $push: { chat: entry } });
    return entry;
  });
}

// Au démarrage : réarme les horloges des parties en ligne encore en cours.
async function resumeOnlineClocks() {
  const games = await Game.find({ mode: GAME_MODES.ONLINE, status: GAME_STATUS.ONGOING });
  games.forEach(scheduleClockTimer);
  return games.length;
}

function stopAllClockTimers() {
  for (const key of [...clockTimers.keys()]) {
    clearClockTimer(key);
  }
}

module.exports = {
  addChatMessage,
  applyMove,
  buildPublicGame,
  computeTermination,
  createGame,
  enforceTimeout,
  findGameById,
  gameEvents,
  getColorFromUser,
  getGameState,
  hasMatingMaterial,
  isParticipant,
  listGamesForUser,
  playAiMove,
  rebuildChess,
  resignGame,
  resumeOnlineClocks,
  stopAllClockTimers,
  timeoutResult,
  withGameLock
};
