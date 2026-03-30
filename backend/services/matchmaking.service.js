const queue = [];
const socketRegistry = new Map();

function registerSocket(userId, socketId) {
  socketRegistry.set(String(userId), socketId);
}

function unregisterSocket(userId) {
  queue.splice(
    0,
    queue.length,
    ...queue.filter((entry) => String(entry.userId) !== String(userId))
  );
  socketRegistry.delete(String(userId));
}

function enqueuePlayer({ userId, preferences }) {
  const existingEntryIndex = queue.findIndex(
    (entry) => String(entry.userId) === String(userId)
  );

  if (existingEntryIndex !== -1) {
    queue.splice(existingEntryIndex, 1);
  }

  const candidateIndex = queue.findIndex((entry) => {
    if (String(entry.userId) === String(userId)) {
      return false;
    }

    return (
      entry.preferences.initialMs === preferences.initialMs &&
      entry.preferences.incrementMs === preferences.incrementMs &&
      entry.preferences.rated === preferences.rated
    );
  });

  if (candidateIndex !== -1) {
    const opponent = queue.splice(candidateIndex, 1)[0];
    return { matched: true, opponent };
  }

  const entry = {
    userId,
    socketId: socketRegistry.get(String(userId)),
    preferences,
    joinedAt: new Date()
  };

  queue.push(entry);
  return { matched: false };
}

function leaveQueue(userId) {
  const index = queue.findIndex((entry) => String(entry.userId) === String(userId));
  if (index !== -1) {
    queue.splice(index, 1);
  }
}

function getSocketId(userId) {
  return socketRegistry.get(String(userId));
}

module.exports = {
  enqueuePlayer,
  getSocketId,
  leaveQueue,
  registerSocket,
  unregisterSocket
};
