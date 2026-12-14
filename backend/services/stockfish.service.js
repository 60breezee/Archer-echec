const { spawn } = require("child_process");
const { Chess } = require("chess.js");
const AppError = require("../utils/AppError");
const logger = require("../utils/logger");

// Nombre maximal de moteurs lancés en même temps (instance Render gratuite : 0,1 CPU).
const MAX_CONCURRENT_ENGINES = Number(process.env.STOCKFISH_MAX_CONCURRENCY || 2);
let running = 0;
const waiting = [];

async function acquireSlot() {
  if (running < MAX_CONCURRENT_ENGINES) {
    running += 1;
    return;
  }

  await new Promise((resolve) => waiting.push(resolve));
  running += 1;
}

function releaseSlot() {
  running -= 1;
  const next = waiting.shift();
  if (next) {
    next();
  }
}

function createEngineProcess() {
  if (process.env.STOCKFISH_DISABLED === "1") {
    return null;
  }

  const enginePath = process.env.STOCKFISH_PATH;

  // Binaire Stockfish natif installé sur le serveur.
  if (enginePath) {
    return spawn(enginePath, [], { stdio: ["pipe", "pipe", "pipe"] });
  }

  // Sinon, Stockfish WebAssembly du paquet npm "stockfish", lancé via Node.
  try {
    const bundledEngine = require.resolve("stockfish/bin/stockfish-18-lite-single.js");
    return spawn(process.execPath, [bundledEngine], { stdio: ["pipe", "pipe", "pipe"] });
  } catch (error) {
    return null;
  }
}

// Niveau 1 à 20 -> réglages moteur. Les niveaux bas limitent aussi la profondeur,
// sinon même "Skill Level 0" joue beaucoup trop fort pour un débutant.
function mapDifficulty(level = 8) {
  const safeLevel = Math.max(1, Math.min(20, Math.round(Number(level) || 8)));
  const skill = Math.round(((safeLevel - 1) * 20) / 19);
  const movetime = 120 + safeLevel * 45;
  const depth = safeLevel <= 6 ? safeLevel + 1 : null;

  return { level: safeLevel, skill, movetime, depth };
}

const PIECE_VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

function scoreMove(chess, move) {
  let score = 0;

  if (move.captured) {
    score += PIECE_VALUES[move.captured] || 0;
  }

  if (move.promotion) {
    score += PIECE_VALUES[move.promotion] || 0;
  }

  chess.move(move);

  if (chess.isCheckmate()) {
    score += 100000;
  } else if (chess.inCheck()) {
    score += 40;
  }

  score += Math.random();
  chess.undo();
  return score;
}

// Repli sans moteur : heuristique simple (captures, mats, échecs).
function getFallbackMove(fen) {
  const chess = new Chess(fen);
  const moves = chess.moves({ verbose: true });

  if (!moves.length) {
    throw new AppError("Aucun coup légal dans cette position.", 400);
  }

  const bestMove = moves
    .map((move) => ({ move, score: scoreMove(chess, move) }))
    .sort((left, right) => right.score - left.score)[0].move;

  return bestMove.from + bestMove.to + (bestMove.promotion || "");
}

function isLegal(fen, uci) {
  try {
    const chess = new Chess(fen);
    chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
    return true;
  } catch (error) {
    return false;
  }
}

function runEngine({ fen, skill, movetime, depth }) {
  const engine = createEngineProcess();

  if (!engine) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    let stdout = "";
    let settled = false;

    const finish = (value, reason) => {
      if (settled) {
        return;
      }

      settled = true;
      clearTimeout(timeout);

      if (reason) {
        logger.warn("stockfish_fallback", { reason });
      }

      try {
        engine.stdin.write("quit\n");
      } catch (error) {
        // Tube déjà fermé.
      }
      engine.kill();
      resolve(value);
    };

    const timeout = setTimeout(() => finish(null, "timeout"), Math.max(4000, movetime + 3000));

    engine.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
      const match = stdout.match(/bestmove\s([a-h][1-8][a-h][1-8][qrbn]?)/);

      if (match) {
        finish(match[1]);
      } else if (/bestmove\s\(none\)/.test(stdout)) {
        finish(null, "no_move");
      }
    });

    // Les sorties d’avertissement sur stderr ne doivent pas faire abandonner le moteur.
    engine.stderr.on("data", () => {});
    engine.stdin.on("error", () => finish(null, "stdin_error"));
    engine.on("error", () => finish(null, "spawn_error"));
    engine.on("exit", () => finish(null, "exited"));

    engine.stdin.write("uci\n");
    engine.stdin.write("setoption name Skill Level value " + skill + "\n");
    engine.stdin.write("isready\n");
    engine.stdin.write("ucinewgame\n");
    engine.stdin.write("position fen " + fen + "\n");
    engine.stdin.write(depth ? "go depth " + depth + " movetime " + movetime + "\n" : "go movetime " + movetime + "\n");
  });
}

async function getBestMove({ fen, level }) {
  const settings = mapDifficulty(level);

  await acquireSlot();
  try {
    const engineMove = await runEngine({ fen, ...settings });

    if (engineMove && isLegal(fen, engineMove)) {
      return engineMove;
    }

    return getFallbackMove(fen);
  } finally {
    releaseSlot();
  }
}

module.exports = {
  getBestMove,
  getFallbackMove,
  mapDifficulty
};
