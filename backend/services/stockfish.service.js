const { spawn } = require("child_process");
const { Chess } = require("chess.js");
const AppError = require("../utils/AppError");

function createEngineProcess() {
  const enginePath = process.env.STOCKFISH_PATH;

  // Binaire Stockfish natif installe sur le serveur.
  if (enginePath) {
    return spawn(enginePath, [], {
      stdio: ["pipe", "pipe", "pipe"]
    });
  }

  // Sinon, Stockfish WebAssembly fourni par le paquet npm "stockfish"
  // (deja dans les dependances), lance via Node. Utile sur les hebergeurs
  // ou l'on ne peut pas installer de binaire natif.
  try {
    const bundledEngine = require.resolve("stockfish/bin/stockfish-18-lite-single.js");
    return spawn(process.execPath, [bundledEngine], {
      stdio: ["pipe", "pipe", "pipe"]
    });
  } catch (error) {
    return null;
  }
}

function mapDifficulty(level = 8) {
  const safeLevel = Math.max(1, Math.min(20, level));
  return {
    skill: Math.min(20, safeLevel * 2),
    movetime: 150 + safeLevel * 100
  };
}

function scoreMove(chess, move) {
  const pieceValues = {
    p: 100,
    n: 320,
    b: 330,
    r: 500,
    q: 900,
    k: 20000
  };

  let score = 0;

  if (move.captured) {
    score += pieceValues[move.captured] || 0;
  }

  if (move.promotion) {
    score += pieceValues[move.promotion] || 0;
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

function getFallbackMove(fen) {
  const chess = new Chess(fen);
  const moves = chess.moves({ verbose: true });

  if (!moves.length) {
    throw new AppError("No legal moves available for the current position.", 400);
  }

  const rankedMoves = moves
    .map((move) => ({
      move,
      score: scoreMove(chess, move)
    }))
    .sort((left, right) => right.score - left.score);

  const bestMove = rankedMoves[0].move;
  return `${bestMove.from}${bestMove.to}${bestMove.promotion || ""}`;
}

async function getBestMove({ fen, level }) {
  const engine = createEngineProcess();
  const { skill, movetime } = mapDifficulty(level);

  if (!engine) {
    return getFallbackMove(fen);
  }

  return new Promise((resolve, reject) => {
    let stdout = "";
    let settled = false;

    const finalize = (handler) => {
      if (settled) {
        return;
      }

      settled = true;
      cleanup();
      handler();
    };

    const cleanup = () => {
      if (!engine.killed) {
        try {
          engine.stdin.write("quit\n");
        } catch (error) {
          // Ignore broken pipe during shutdown.
        }
        engine.kill();
      }
    };

    const timeout = setTimeout(() => {
      finalize(() => resolve(getFallbackMove(fen)));
    }, Math.max(3000, movetime + 1000));

    engine.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
      const match = stdout.match(/bestmove\s([a-h][1-8][a-h][1-8][qrbn]?)/);

      if (match) {
        clearTimeout(timeout);
        finalize(() => resolve(match[1]));
      }
    });

    engine.stderr.on("data", (chunk) => {
      const errorMessage = chunk.toString().trim();
      if (errorMessage) {
        clearTimeout(timeout);
        finalize(() => resolve(getFallbackMove(fen)));
      }
    });

    engine.on("error", (error) => {
      clearTimeout(timeout);
      finalize(() => resolve(getFallbackMove(fen)));
    });

    engine.on("exit", (code) => {
      if (!settled && code !== 0) {
        clearTimeout(timeout);
        finalize(() => resolve(getFallbackMove(fen)));
      }
    });

    engine.stdin.write("uci\n");
    engine.stdin.write(`setoption name Skill Level value ${skill}\n`);
    engine.stdin.write(`position fen ${fen}\n`);
    engine.stdin.write(`go movetime ${movetime}\n`);
  });
}

module.exports = {
  getBestMove
};
