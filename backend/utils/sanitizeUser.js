function sanitizeUser(user) {
  if (!user) {
    return null;
  }

  return {
    id: user._id || user.id,
    username: user.username,
    email: user.email,
    avatar: user.avatar,
    rating: user.rating,
    gamesPlayed: user.gamesPlayed,
    wins: user.wins,
    losses: user.losses,
    draws: user.draws,
    country: user.country,
    bio: user.bio,
    createdAt: user.createdAt
  };
}

module.exports = sanitizeUser;
