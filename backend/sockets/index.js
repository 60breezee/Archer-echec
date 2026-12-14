const User = require("../models/User");
const AppError = require("../utils/AppError");
const logger = require("../utils/logger");
const sanitizeUser = require("../utils/sanitizeUser");
const { GAME_MODES, GAME_STATUS } = require("../utils/constants");
const { normalizeTimeControl } = require("../utils/validation");
const { normalizeError } = require("../middleware/error.middleware");
const { verifyToken } = require("../services/token.service");
const {
  addChatMessage,
  applyMove,
  buildPublicGame,
  createGame,
  gameEvents,
  getColorFromUser,
  getGameState,
  resignGame
} = require("../services/game.service");
const {
  enqueuePlayer,
  getSocketIds,
  leaveQueue,
  registerSocket,
  unregisterSocket
} = require("../services/matchmaking.service");

const OBJECT_ID = /^[a-f0-9]{24}$/i;

async function socketAuthMiddleware(socket, next) {
  try {
    const token = socket.handshake.auth?.token;

    if (!token || typeof token !== "string") {
      return next(new AppError("Socket authentication token missing.", 401));
    }

    const decoded = verifyToken(token);
    const user = await User.findById(decoded.id);

    if (!user) {
      return next(new AppError("User not found.", 401));
    }

    socket.user = user;
    next();
  } catch (error) {
    next(new AppError("Invalid socket token.", 401));
  }
}

// Petit seau à jetons par socket : coupe le spam d’évènements.
function createRateLimiter({ capacity, refillPerSecond }) {
  let tokens = capacity;
  let last = Date.now();

  return () => {
    const now = Date.now();
    tokens = Math.min(capacity, tokens + ((now - last) / 1000) * refillPerSecond);
    last = now;

    if (tokens < 1) {
      return false;
    }

    tokens -= 1;
    return true;
  };
}

function roomOf(gameId) {
  return "game:" + gameId;
}

function registerGameSocketHandlers(io) {
  io.use(socketAuthMiddleware);

  // Fins de partie décidées par le serveur (drapeau tombé) : on prévient la salle.
  const onFinished = (game) => {
    io.to(roomOf(game._id)).emit("game:state", { game: buildPublicGame(game) });
  };
  gameEvents.on("game:finished", onFinished);

  io.on("connection", (socket) => {
    const userId = String(socket.user._id);
    const eventAllowed = createRateLimiter({ capacity: 20, refillPerSecond: 8 });
    const chatAllowed = createRateLimiter({ capacity: 5, refillPerSecond: 0.5 });

    registerSocket(userId, socket.id);
    socket.join("user:" + userId);
    socket.emit("socket:ready", { user: sanitizeUser(socket.user, { self: true }) });

    // Enveloppe commune : validation, anti-spam, et aucune promesse rejetée non gérée
    // (une exception non attrapée faisait tomber tout le serveur).
    const on = (event, handler, { errorEvent = "game:error", limiter = eventAllowed } = {}) => {
      socket.on(event, async (payload, ack) => {
        if (!limiter()) {
          socket.emit(errorEvent, { message: "Trop d’actions, ralentis un peu." });
          return;
        }

        try {
          await handler(payload && typeof payload === "object" ? payload : {});
          if (typeof ack === "function") {
            ack({ ok: true });
          }
        } catch (error) {
          const { statusCode, message } = normalizeError(error);
          if (statusCode >= 500) {
            logger.error("socket_handler_failed", { event, error: error.message });
          }
          socket.emit(errorEvent, { message, event });
          if (typeof ack === "function") {
            ack({ ok: false, message });
          }
        }
      });
    };

    const requireGameId = (gameId) => {
      if (typeof gameId !== "string" || !OBJECT_ID.test(gameId)) {
        throw new AppError("Partie introuvable.", 404);
      }
      return gameId;
    };

    on(
      "matchmaking:join",
      async (payload) => {
        const { initialMinutes, incrementSeconds } = normalizeTimeControl(payload);
        const preferences = {
          initialMs: initialMinutes * 60 * 1000,
          incrementMs: incrementSeconds * 1000,
          rated: payload.rated !== false
        };

        const result = enqueuePlayer({ userId, socketId: socket.id, preferences });

        if (!result.matched) {
          socket.emit("matchmaking:queued", preferences);
          return;
        }

        const opponentSockets = getSocketIds(result.opponent.userId);

        if (!opponentSockets.length) {
          // L’adversaire est parti entre-temps : on reprend la file.
          enqueuePlayer({ userId, socketId: socket.id, preferences });
          socket.emit("matchmaking:queued", preferences);
          return;
        }

        const whiteFirst = Math.random() < 0.5;
        let game;

        try {
          game = await createGame({
            mode: GAME_MODES.ONLINE,
            whitePlayer: whiteFirst ? userId : result.opponent.userId,
            blackPlayer: whiteFirst ? result.opponent.userId : userId,
            isRated: preferences.rated,
            timeControl: { initialMinutes, incrementSeconds }
          });
        } catch (error) {
          io.to(result.opponent.socketId).emit("matchmaking:error", {
            message: "Impossible de créer la partie, relance la recherche."
          });
          throw error;
        }

        const room = roomOf(game._id);
        socket.join(room);
        // Toutes les sockets (onglets) de l’adversaire rejoignent la salle.
        opponentSockets.forEach((socketId) => io.sockets.sockets.get(socketId)?.join(room));

        io.to(room).emit("matchmaking:matched", { room, game: buildPublicGame(game) });
      },
      { errorEvent: "matchmaking:error" }
    );

    on("matchmaking:leave", async () => {
      leaveQueue(userId);
      socket.emit("matchmaking:left");
    });

    on("game:join", async ({ gameId }) => {
      const game = await getGameState(requireGameId(gameId));
      const room = roomOf(game._id);
      socket.join(room);
      socket.emit("game:state", { game: buildPublicGame(game) });

      const color = getColorFromUser(game, userId);
      if (color) {
        socket.data.gameColors = { ...(socket.data.gameColors || {}), [String(game._id)]: color };
        socket.to(room).emit("game:presence", { color, online: true });

        // Indique au joueur qui revient si son adversaire est présent.
        const opponentId = color === "w" ? game.blackPlayer?._id : game.whitePlayer?._id;
        if (opponentId) {
          const roomSockets = io.sockets.adapter.rooms.get(room) || new Set();
          const opponentOnline = getSocketIds(opponentId).some((id) => roomSockets.has(id));
          socket.emit("game:presence", { color: color === "w" ? "b" : "w", online: opponentOnline });
        }
      }
    });

    on("game:leave", async ({ gameId }) => {
      socket.leave(roomOf(requireGameId(gameId)));
    });

    on("game:move", async ({ gameId, move }) => {
      const game = await applyMove({ gameId: requireGameId(gameId), userId, move });
      io.to(roomOf(gameId)).emit("game:state", { game: buildPublicGame(game) });
    });

    on("game:resign", async ({ gameId }) => {
      const game = await resignGame({ gameId: requireGameId(gameId), userId });
      io.to(roomOf(gameId)).emit("game:state", { game: buildPublicGame(game) });
    });

    on(
      "game:chat",
      async ({ gameId, message }) => {
        const chatMessage = await addChatMessage({ gameId: requireGameId(gameId), userId, message });
        io.to(roomOf(gameId)).emit("game:chat", chatMessage);
      },
      { limiter: chatAllowed }
    );

    socket.on("disconnect", () => {
      const wasLast = unregisterSocket(userId, socket.id);

      if (wasLast) {
        // Prévient l’adversaire ; l’horloge serveur continue de tourner.
        for (const [gameId, color] of Object.entries(socket.data.gameColors || {})) {
          socket.to(roomOf(gameId)).emit("game:presence", { color, online: false });
        }
      }
    });
  });

  return () => gameEvents.off("game:finished", onFinished);
}

module.exports = registerGameSocketHandlers;
module.exports.GAME_STATUS = GAME_STATUS;
