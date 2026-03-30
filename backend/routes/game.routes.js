const express = require("express");
const {
  createGameSession,
  getGame,
  movePiece,
  myGames,
  requestAiMove,
  resign
} = require("../controllers/game.controller");
const { optionalProtect, protect } = require("../middleware/auth.middleware");

const router = express.Router();

router.get("/mine", protect, myGames);
router.post("/", optionalProtect, createGameSession);
router.get("/:gameId", getGame);
router.post("/:gameId/move", optionalProtect, movePiece);
router.post("/:gameId/ai-move", optionalProtect, requestAiMove);
router.post("/:gameId/resign", protect, resign);

module.exports = router;
