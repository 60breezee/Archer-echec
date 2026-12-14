const GAME_MODES = {
  LOCAL: "local",
  AI: "ai",
  ONLINE: "online"
};

const GAME_STATUS = {
  WAITING: "waiting",
  ONGOING: "ongoing",
  COMPLETED: "completed",
  ABORTED: "aborted"
};

const GAME_TERMINATION = {
  CHECKMATE: "checkmate",
  RESIGNATION: "resignation",
  TIMEOUT: "timeout",
  STALEMATE: "stalemate",
  THREEFOLD: "threefold_repetition",
  FIFTY_MOVES: "fifty_move_rule",
  INSUFFICIENT: "insufficient_material",
  TIMEOUT_VS_INSUFFICIENT: "timeout_vs_insufficient_material",
  DRAW: "draw",
  ABORTED: "aborted"
};

// Bornes acceptées pour les cadences (minutes / secondes).
const TIME_LIMITS = {
  MIN_MINUTES: 1,
  MAX_MINUTES: 60,
  MIN_INCREMENT: 0,
  MAX_INCREMENT: 60
};

const AI_LEVELS = {
  MIN: 1,
  MAX: 20,
  DEFAULT: 8
};

const CHAT_LIMITS = {
  MAX_LENGTH: 300,
  MAX_MESSAGES_PER_GAME: 300
};

module.exports = {
  AI_LEVELS,
  CHAT_LIMITS,
  GAME_MODES,
  GAME_STATUS,
  GAME_TERMINATION,
  TIME_LIMITS
};
