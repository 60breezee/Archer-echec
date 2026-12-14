// K-factor façon FIDE : 40 tant que le joueur est provisoire (< 30 parties), puis 20.
const PROVISIONAL_GAMES = 30;
const MIN_RATING = 100;

function getExpectedScore(playerRating, opponentRating) {
  return 1 / (1 + 10 ** ((opponentRating - playerRating) / 400));
}

function getKFactor(gamesPlayed = 0) {
  return gamesPlayed < PROVISIONAL_GAMES ? 40 : 20;
}

function calculateElo(playerRating, opponentRating, actualScore, gamesPlayed = PROVISIONAL_GAMES) {
  const expectedScore = getExpectedScore(playerRating, opponentRating);
  const next = Math.round(playerRating + getKFactor(gamesPlayed) * (actualScore - expectedScore));
  return Math.max(MIN_RATING, next);
}

module.exports = {
  calculateElo,
  getExpectedScore,
  getKFactor
};
