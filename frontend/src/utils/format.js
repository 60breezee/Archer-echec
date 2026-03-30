export function formatClock(milliseconds = 0) {
  const safeMs = Math.max(0, milliseconds);
  const totalSeconds = Math.floor(safeMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function formatResult(result) {
  if (!result?.winner) {
    return "Partie en cours";
  }

  if (result.winner === "draw") {
    return "Nulle";
  }

  return result.winner === "white" ? "Victoire des blancs" : "Victoire des noirs";
}

export function formatMode(mode) {
  switch (mode) {
    case "local":
      return "Local";
    case "ai":
      return "IA";
    case "online":
      return "En ligne";
    default:
      return mode;
  }
}
