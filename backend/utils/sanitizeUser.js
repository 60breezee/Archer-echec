// L’e-mail n’est renvoyé qu’à son propriétaire (option self).
function sanitizeUser(user, { self = false } = {}) {
  if (!user) {
    return null;
  }

  return {
    id: user._id || user.id,
    username: user.username,
    ...(self ? { email: user.email } : {}),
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
