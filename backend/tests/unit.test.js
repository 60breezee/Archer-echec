require("./helpers");
const test = require("node:test");
const assert = require("node:assert/strict");
const { Chess } = require("chess.js");
const { calculateElo, getKFactor } = require("../services/elo.service");
const { mapDifficulty, getFallbackMove } = require("../services/stockfish.service");
const {
  computeTermination,
  hasMatingMaterial,
  rebuildChess,
  timeoutResult
} = require("../services/game.service");
const {
  normalizeTimeControl,
  validateChatMessage,
  validateMovePayload,
  validateProfileUpdate,
  validateRegistration
} = require("../utils/validation");
const { normalizeError } = require("../middleware/error.middleware");

test("ELO : gain symétrique à classement égal, K provisoire puis établi", () => {
  assert.equal(calculateElo(1200, 1200, 1, 0), 1220);
  assert.equal(calculateElo(1200, 1200, 0, 0), 1180);
  assert.equal(calculateElo(1200, 1200, 0.5, 50), 1200);
  assert.equal(getKFactor(5), 40);
  assert.equal(getKFactor(30), 20);
  assert.ok(calculateElo(100, 2800, 0, 0) >= 100, "plancher de classement");
});

test("Règles : mat, pat, matériel insuffisant, 50 coups, triple répétition", () => {
  const mate = new Chess("rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3");
  assert.equal(computeTermination(mate).termination, "checkmate");
  assert.equal(computeTermination(mate).winner, "black");

  const stalemate = new Chess("7k/5Q2/6K1/8/8/8/8/8 b - - 0 1");
  assert.equal(computeTermination(stalemate).termination, "stalemate");

  const bare = new Chess("8/8/8/4k3/8/8/8/4K3 w - - 0 1");
  assert.equal(computeTermination(bare).termination, "insufficient_material");

  const fifty = new Chess("8/8/8/4k3/8/8/4R3/4K3 w - - 100 80");
  assert.equal(computeTermination(fifty).termination, "fifty_move_rule");

  // Triple répétition : impossible à voir depuis la seule FEN, d’où rebuildChess.
  const moves = ["g1f3", "g8f6", "f3g1", "f6g8", "g1f3", "g8f6", "f3g1", "f6g8"];
  const replay = new Chess();
  const game = { _id: "x", moves: [], currentFen: "" };
  moves.forEach((lan) => {
    replay.move({ from: lan.slice(0, 2), to: lan.slice(2, 4) });
    game.moves.push({ lan });
  });
  game.currentFen = replay.fen();
  assert.equal(computeTermination(new Chess(game.currentFen)), null, "la FEN seule ne suffit pas");
  assert.equal(computeTermination(rebuildChess(game)).termination, "threefold_repetition");
});

test("Temps écoulé contre matériel insuffisant = nulle", () => {
  const loneKing = new Chess("8/8/8/4k3/8/8/8/4KQ2 b - - 0 1");
  assert.equal(timeoutResult(loneKing, "w").winner, "draw");
  assert.equal(timeoutResult(loneKing, "b").winner, "white");
  assert.equal(hasMatingMaterial(new Chess("8/8/8/4k3/8/8/8/4KN2 w - - 0 1"), "w"), false);
});

test("Stockfish : niveaux 1 à 20 réellement distincts et repli légal", () => {
  const skills = new Set();
  for (let level = 1; level <= 20; level += 1) {
    skills.add(mapDifficulty(level).skill);
  }
  assert.equal(mapDifficulty(1).skill, 0);
  assert.equal(mapDifficulty(20).skill, 20);
  assert.ok(skills.size >= 18);
  assert.equal(mapDifficulty(99).level, 20);
  const move = getFallbackMove("rnb1kbnr/pppp1ppp/8/4p3/5PPq/8/PPPPP2P/RNBQKBNR b KQkq - 0 3");
  assert.ok(/^[a-h][1-8][a-h][1-8]/.test(move));
});

test("Validation des entrées", () => {
  assert.throws(() => validateRegistration({ username: "ab", email: "a@b.co", password: "12345678" }));
  assert.throws(() => validateRegistration({ username: "abc", email: { $gt: "" }, password: "12345678" }));
  assert.throws(() => validateRegistration({ username: "abc", email: "pas-un-mail", password: "12345678" }));
  assert.deepEqual(validateRegistration({ username: " Archer ", email: " A@B.co ", password: "12345678" }), {
    username: "Archer",
    email: "a@b.co",
    password: "12345678"
  });
  assert.deepEqual(normalizeTimeControl({ initialMinutes: -4, incrementSeconds: 900 }), {
    initialMinutes: 1,
    incrementSeconds: 60
  });
  assert.deepEqual(normalizeTimeControl({ initialMinutes: "abc" }), { initialMinutes: 5, incrementSeconds: 0 });
  assert.throws(() => validateMovePayload({ from: "e2", to: "e9" }));
  assert.throws(() => validateMovePayload({ from: "e7", to: "e8", promotion: "k" }));
  assert.throws(() => validateProfileUpdate({ avatar: "javascript:alert(1)" }));
  assert.throws(() => validateChatMessage("x".repeat(301)));
  assert.equal(validateChatMessage("  salut\u0007 "), "salut");
});

test("Erreurs normalisées (plus de 500 pour une erreur client)", () => {
  assert.equal(normalizeError({ name: "CastError" }).statusCode, 404);
  assert.equal(normalizeError({ name: "JsonWebTokenError" }).statusCode, 401);
  assert.equal(normalizeError({ code: 11000 }).statusCode, 409);
  assert.equal(normalizeError(new Error("boom")).statusCode, 500);
  assert.equal(normalizeError(new Error("boom")).message, "Erreur interne du serveur.");
});
