export function formatClock(milliseconds = 0) {
  const safeMs = Math.max(0, milliseconds);
  // Sous 10 s, on affiche les dixièmes : la fin de pendule devient lisible.
  if (safeMs < 10000) {
    const tenths = Math.floor(safeMs / 100);
    return "0:0" + Math.floor(tenths / 10) + "." + (tenths % 10);
  }
  const totalSeconds = Math.ceil(safeMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");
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

const TERMINATIONS = {
  checkmate: "Échec et mat",
  resignation: "Abandon",
  timeout: "Temps écoulé",
  stalemate: "Pat",
  threefold_repetition: "Triple répétition",
  fifty_move_rule: "Règle des 50 coups",
  insufficient_material: "Matériel insuffisant",
  timeout_vs_insufficient_material: "Temps écoulé, matériel insuffisant",
  draw: "Nulle",
  aborted: "Partie annulée"
};

export function formatTermination(result) {
  return TERMINATIONS[result?.termination] || result?.reason || "";
}

export function formatRatingDelta(delta) {
  if (typeof delta !== "number") {
    return "";
  }
  return (delta > 0 ? "+" : delta < 0 ? "−" : "±") + Math.abs(delta);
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
