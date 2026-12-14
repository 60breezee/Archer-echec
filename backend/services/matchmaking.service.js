// File d’attente en mémoire (une seule instance Node). Un utilisateur peut avoir
// plusieurs sockets (onglets) : on les suit toutes.
const queue = [];
const socketRegistry = new Map();

function key(userId) {
  return String(userId);
}

function registerSocket(userId, socketId) {
  const sockets = socketRegistry.get(key(userId)) || new Set();
  sockets.add(socketId);
  socketRegistry.set(key(userId), sockets);
}

// Renvoie true si c’était la dernière socket de l’utilisateur.
function unregisterSocket(userId, socketId) {
  const sockets = socketRegistry.get(key(userId));

  if (sockets) {
    sockets.delete(socketId);
    if (sockets.size) {
      // La socket qui a quitté était peut-être celle qui attendait dans la file.
      const index = queue.findIndex((entry) => entry.socketId === socketId);
      if (index !== -1) {
        queue.splice(index, 1);
      }
      return false;
    }
  }

  socketRegistry.delete(key(userId));
  leaveQueue(userId);
  return true;
}

function samePreferences(left, right) {
  return (
    left.initialMs === right.initialMs &&
    left.incrementMs === right.incrementMs &&
    left.rated === right.rated
  );
}

function enqueuePlayer({ userId, socketId, preferences }) {
  leaveQueue(userId);

  const candidateIndex = queue.findIndex(
    (entry) => entry.userId !== key(userId) && samePreferences(entry.preferences, preferences)
  );

  if (candidateIndex !== -1) {
    const opponent = queue.splice(candidateIndex, 1)[0];
    return { matched: true, opponent };
  }

  queue.push({ userId: key(userId), socketId, preferences, joinedAt: new Date() });
  return { matched: false };
}

function leaveQueue(userId) {
  for (let index = queue.length - 1; index >= 0; index -= 1) {
    if (queue[index].userId === key(userId)) {
      queue.splice(index, 1);
    }
  }
}

function isQueued(userId) {
  return queue.some((entry) => entry.userId === key(userId));
}

function getSocketIds(userId) {
  return [...(socketRegistry.get(key(userId)) || [])];
}

function resetMatchmaking() {
  queue.splice(0, queue.length);
  socketRegistry.clear();
}

module.exports = {
  enqueuePlayer,
  getSocketIds,
  isQueued,
  leaveQueue,
  registerSocket,
  resetMatchmaking,
  unregisterSocket
};
