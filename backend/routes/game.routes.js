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
router.post("/:gameId/ai-move", protect, requestAiMove);
// Authentification facultative : l’abandon en partie locale anonyme doit fonctionner.
router.post("/:gameId/resign", optionalProtect, resign);

module.exports = router;
