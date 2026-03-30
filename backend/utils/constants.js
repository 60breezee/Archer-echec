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
  INSUFFICIENT: "insufficient_material",
  DRAW: "draw",
  ABORTED: "aborted"
};

module.exports = {
  GAME_MODES,
  GAME_STATUS,
  GAME_TERMINATION
};
