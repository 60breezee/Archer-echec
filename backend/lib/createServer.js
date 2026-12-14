const http = require("http");
const { Server } = require("socket.io");
const { createApp } = require("../app");
const { getAllowedOrigins } = require("../config/env");
const registerGameSocketHandlers = require("../sockets");

function createServer() {
  const app = createApp();
  const server = http.createServer(app);
  const io = new Server(server, {
    cors: {
      origin: getAllowedOrigins(),
      credentials: true
    },
    maxHttpBufferSize: 16 * 1024,
    pingInterval: 20000,
    pingTimeout: 20000,
    // Récupère les évènements manqués lors d’une courte coupure réseau.
    connectionStateRecovery: {
      maxDisconnectionDuration: 2 * 60 * 1000,
      skipMiddlewares: false
    }
  });

  const detach = registerGameSocketHandlers(io);
  return { app, server, io, detach };
}

module.exports = createServer;
