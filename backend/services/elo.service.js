const K_FACTOR = 24;

function getExpectedScore(playerRating, opponentRating) {
  return 1 / (1 + 10 ** ((opponentRating - playerRating) / 400));
}

function calculateElo(playerRating, opponentRating, actualScore) {
  const expectedScore = getExpectedScore(playerRating, opponentRating);
  return Math.round(playerRating + K_FACTOR * (actualScore - expectedScore));
}

module.exports = {
  calculateElo
};
