const { clearDb, startDb, stopDb, uniqueUser } = require("./helpers");
const test = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const { io: connect } = require("socket.io-client");
const createServer = require("../lib/createServer");
const Game = require("../models/Game");
const User = require("../models/User");
const { stopAllClockTimers, enforceTimeout } = require("../services/game.service");
const { resetMatchmaking } = require("../services/matchmaking.service");

let ctx;
let baseUrl;
const sockets = [];

function waitFor(socket, event, predicate = () => true, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error("timeout en attendant " + event));
    }, timeout);
    function handler(payload) {
      if (predicate(payload)) {
        clearTimeout(timer);
        socket.off(event, handler);
        resolve(payload);
      }
    }
    socket.on(event, handler);
  });
}

async function player() {
  const payload = uniqueUser("sock");
  const res = await request(ctx.app).post("/api/auth/register").send(payload);
  const socket = connect(baseUrl, { auth: { token: res.body.token }, transports: ["websocket"], forceNew: true });
  sockets.push(socket);
  await waitFor(socket, "socket:ready");
  return { socket, user: res.body.user, token: res.body.token };
}

async function matchTwo(rated = true) {
  const a = await player();
  const b = await player();
  const matchedA = waitFor(a.socket, "matchmaking:matched");
  const matchedB = waitFor(b.socket, "matchmaking:matched");
  a.socket.emit("matchmaking:join", { initialMinutes: 3, incrementSeconds: 2, rated });
  await waitFor(a.socket, "matchmaking:queued");
  b.socket.emit("matchmaking:join", { initialMinutes: 3, incrementSeconds: 2, rated });
  const [{ game }] = await Promise.all([matchedA, matchedB]);
  const white = String(game.whitePlayer._id) === String(a.user.id) ? a : b;
  const black = white === a ? b : a;
  return { game, white, black };
}

test.before(async () => {
  await startDb();
  ctx = createServer();
  await new Promise((resolve) => ctx.server.listen(0, "127.0.0.1", resolve));
  baseUrl = "http://127.0.0.1:" + ctx.server.address().port;
});

test.after(async () => {
  sockets.forEach((socket) => socket.disconnect());
  stopAllClockTimers();
  ctx.detach();
  ctx.io.close();
  await new Promise((resolve) => ctx.server.close(resolve));
  await stopDb();
});

test.beforeEach(async () => {
  sockets.splice(0).forEach((socket) => socket.disconnect());
  resetMatchmaking();
  await clearDb();
});

test("Socket refusée sans jeton valide", async () => {
  const socket = connect(baseUrl, { auth: { token: "faux" }, transports: ["websocket"], forceNew: true });
  sockets.push(socket);
  const error = await waitFor(socket, "connect_error");
  assert.match(error.message, /Invalid socket token/);
});

test("Matchmaking, coups arbitrés serveur, tour, chat réservé aux joueurs", async () => {
  const { game, white, black } = await matchTwo();
  assert.equal(game.clocks.initialMs, 180000);
  assert.equal(game.clocks.incrementMs, 2000);

  // Coup hors tour refusé.
  black.socket.emit("game:move", { gameId: game.id, move: { from: "e7", to: "e5" } });
  assert.match((await waitFor(black.socket, "game:error")).message, /pas ton tour/);

  // Coup illégal refusé.
  white.socket.emit("game:move", { gameId: game.id, move: { from: "e2", to: "e5" } });
  assert.match((await waitFor(white.socket, "game:error")).message, /illégal/);

  const seen = waitFor(black.socket, "game:state", ({ game: g }) => g.moves.length === 1);
  white.socket.emit("game:move", { gameId: game.id, move: { from: "e2", to: "e4" } });
  const state = await seen;
  assert.equal(state.game.moves[0].san, "e4");
  assert.equal(state.game.clocks.activeColor, "b");

  const chat = waitFor(white.socket, "game:chat");
  black.socket.emit("game:chat", { gameId: game.id, message: "  Bonne partie !  " });
  assert.equal((await chat).message, "Bonne partie !");

  // Un intrus authentifié ne peut ni écrire ni jouer.
  const intruder = await player();
  intruder.socket.emit("game:join", { gameId: game.id });
  await waitFor(intruder.socket, "game:state");
  intruder.socket.emit("game:chat", { gameId: game.id, message: "spam" });
  assert.match((await waitFor(intruder.socket, "game:error")).message, /joueurs/);
  intruder.socket.emit("game:move", { gameId: game.id, move: { from: "e7", to: "e5" } });
  assert.match((await waitFor(intruder.socket, "game:error")).message, /participes pas/);
});

test("Charges malveillantes : le serveur ne tombe pas", async () => {
  const a = await player();
  a.socket.emit("game:join", { gameId: "n'importe quoi" });
  assert.match((await waitFor(a.socket, "game:error")).message, /introuvable/);
  a.socket.emit("game:join", null);
  await waitFor(a.socket, "game:error");
  a.socket.emit("game:move", { gameId: { $ne: null }, move: "e4" });
  await waitFor(a.socket, "game:error");
  a.socket.emit("matchmaking:join", { initialMinutes: -10, incrementSeconds: 1e9 });
  const queued = await waitFor(a.socket, "matchmaking:queued");
  assert.equal(queued.initialMs, 60000);
  assert.equal(queued.incrementMs, 60000);
  assert.equal((await request(ctx.app).get("/api/health")).status, 200);
});

test("Abandon : fin de partie diffusée et ELO mis à jour une seule fois", async () => {
  const { game, white, black } = await matchTwo(true);
  const endW = waitFor(white.socket, "game:state", ({ game: g }) => g.status === "completed");
  const endB = waitFor(black.socket, "game:state", ({ game: g }) => g.status === "completed");
  white.socket.emit("game:resign", { gameId: game.id });
  black.socket.emit("game:resign", { gameId: game.id });
  const [state] = await Promise.all([endW, endB]);
  assert.equal(state.game.result.termination, "resignation");
  await new Promise((resolve) => setTimeout(resolve, 150));
  const [w, b] = await Promise.all([User.findById(white.user.id), User.findById(black.user.id)]);
  assert.equal(w.gamesPlayed + b.gamesPlayed, 2, "classement appliqué une seule fois");
  assert.equal(w.rating + b.rating, 2400);
  assert.notEqual(w.rating, 1200);
  const saved = await Game.findById(game.id);
  assert.equal(Math.abs(saved.result.ratingChange.white), 20);
});

test("Horloge serveur : le drapeau tombe même si personne ne joue", async () => {
  const { game, white, black } = await matchTwo(false);
  // Il reste ~300 ms aux blancs : on réarme le minuteur serveur puis on attend sans jouer.
  await Game.updateOne({ _id: game.id }, { $set: { "clocks.lastTickAt": new Date(Date.now() - 179700) } });
  assert.equal(await enforceTimeout(game.id), null, "pas encore tombé");
  const end = await waitFor(black.socket, "game:state", ({ game: g }) => g.status === "completed", 3000);
  assert.equal(end.game.result.termination, "timeout");
  assert.equal(end.game.result.winner, "black");
  assert.equal(end.game.clocks.whiteRemainingMs, 0);
  white.socket.emit("game:join", { gameId: game.id });
  const joined = await waitFor(white.socket, "game:state");
  assert.equal(joined.game.status, "completed");
});

test("Reconnexion : le joueur revient et retrouve l’état, l’adversaire est prévenu", async () => {
  const { game, white, black } = await matchTwo(false);
  white.socket.emit("game:join", { gameId: game.id });
  await waitFor(white.socket, "game:state");
  black.socket.emit("game:join", { gameId: game.id });
  await waitFor(black.socket, "game:state");

  const offline = waitFor(white.socket, "game:presence", (p) => p.online === false);
  black.socket.disconnect();
  await offline;

  const back = connect(baseUrl, { auth: { token: black.token }, transports: ["websocket"], forceNew: true });
  sockets.push(back);
  await waitFor(back, "socket:ready");
  const online = waitFor(white.socket, "game:presence", (p) => p.online === true);
  back.emit("game:join", { gameId: game.id });
  const state = await waitFor(back, "game:state");
  await online;
  assert.equal(state.game.id, game.id);

  const moved = waitFor(back, "game:state", ({ game: g }) => g.moves.length === 1);
  white.socket.emit("game:move", { gameId: game.id, move: { from: "d2", to: "d4" } });
  await moved;
});
