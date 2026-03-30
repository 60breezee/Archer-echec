const jwt = require("jsonwebtoken");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const sanitizeUser = require("../utils/sanitizeUser");
const { GAME_MODES } = require("../utils/constants");
const {
  addChatMessage,
  applyMove,
  buildPublicGame,
  createGame,
  findGameById,
  resignGame
} = require("../services/game.service");
const {
  enqueuePlayer,
  getSocketId,
  leaveQueue,
  registerSocket,
  unregisterSocket
} = require("../services/matchmaking.service");

async function socketAuthMiddleware(socket, next) {
  try {
    const token = socket.handshake.auth?.token;

    if (!token) {
      return next(new AppError("Socket authentication token missing.", 401));
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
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

function registerGameSocketHandlers(io) {
  io.use(socketAuthMiddleware);

  io.on("connection", (socket) => {
    registerSocket(socket.user._id, socket.id);

    socket.emit("socket:ready", {
      user: sanitizeUser(socket.user)
    });

    socket.on("matchmaking:join", async (payload = {}) => {
      const preferences = {
        initialMs: Number(payload.initialMinutes || 5) * 60 * 1000,
        incrementMs: Number(payload.incrementSeconds || 0) * 1000,
        rated: Boolean(payload.rated)
      };

      const result = enqueuePlayer({
        userId: socket.user._id,
        preferences
      });

      if (!result.matched) {
        socket.emit("matchmaking:queued", preferences);
        return;
      }

      const opponentSocketId = getSocketId(result.opponent.userId);

      if (!opponentSocketId) {
        socket.emit("matchmaking:queued", preferences);
        return;
      }

      const whiteFirst = Math.random() > 0.5;
      const game = await createGame({
        mode: GAME_MODES.ONLINE,
        whitePlayer: whiteFirst ? socket.user._id : result.opponent.userId,
        blackPlayer: whiteFirst ? result.opponent.userId : socket.user._id,
        isRated: preferences.rated,
        timeControl: {
          initialMinutes: preferences.initialMs / 60000,
          incrementSeconds: preferences.incrementMs / 1000
        }
      });

      const room = `game:${game._id}`;
      socket.join(room);
      io.sockets.sockets.get(opponentSocketId)?.join(room);

      io.to(room).emit("matchmaking:matched", {
        room,
        game: buildPublicGame(game)
      });
    });

    socket.on("matchmaking:leave", () => {
      leaveQueue(socket.user._id);
      socket.emit("matchmaking:left");
    });

    socket.on("game:join", async ({ gameId }) => {
      const game = await findGameById(gameId);
      socket.join(`game:${game._id}`);
      socket.emit("game:state", {
        game: buildPublicGame(game)
      });
    });

    socket.on("game:move", async ({ gameId, move }) => {
      try {
        const game = await applyMove({
          gameId,
          userId: socket.user._id,
          move
        });

        io.to(`game:${gameId}`).emit("game:state", {
          game: buildPublicGame(game)
        });
      } catch (error) {
        socket.emit("game:error", {
          message: error.message || "Unable to apply move."
        });
      }
    });

    socket.on("game:resign", async ({ gameId }) => {
      try {
        const game = await resignGame({
          gameId,
          userId: socket.user._id
        });

        io.to(`game:${gameId}`).emit("game:state", {
          game: buildPublicGame(game)
        });
      } catch (error) {
        socket.emit("game:error", {
          message: error.message || "Unable to resign."
        });
      }
    });

    socket.on("game:chat", async ({ gameId, message }) => {
      try {
        if (!message || !message.trim()) {
          return;
        }

        const chatMessage = await addChatMessage({
          gameId,
          userId: socket.user._id,
          message
        });

        io.to(`game:${gameId}`).emit("game:chat", chatMessage);
      } catch (error) {
        socket.emit("game:error", {
          message: error.message || "Unable to send chat message."
        });
      }
    });

    socket.on("disconnect", () => {
      unregisterSocket(socket.user._id);
    });
  });
}

module.exports = registerGameSocketHandlers;
