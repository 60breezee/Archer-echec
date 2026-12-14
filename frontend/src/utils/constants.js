const isLocalDev = import.meta.env.DEV;

export const API_URL =
  import.meta.env.VITE_API_URL || (isLocalDev ? "http://localhost:5000/api" : "/api");
export const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL || (isLocalDev ? "http://localhost:5000" : window.location.origin);

if (!isLocalDev && (!import.meta.env.VITE_API_URL || !import.meta.env.VITE_SOCKET_URL)) {
  console.warn(
    "VITE_API_URL / VITE_SOCKET_URL non definies : le frontend appellera sa propre origine. " +
      "Definissez-les dans les variables d'environnement de l'hebergeur."
  );
}

export const GAME_MODES = {
  LOCAL: "local",
  AI: "ai",
  ONLINE: "online"
};

export const MODE_CARDS = [
  {
    id: GAME_MODES.LOCAL,
    title: "Local",
    subtitle: "Deux joueurs sur le même appareil",
    accent: "var(--accent-amber)"
  },
  {
    id: GAME_MODES.AI,
    title: "Contre l'IA",
    subtitle: "Stockfish avec difficulté réglable",
    accent: "var(--accent-blue)"
  },
  {
    id: GAME_MODES.ONLINE,
    title: "En ligne",
    subtitle: "Matchmaking, temps réel, ELO et chat",
    accent: "var(--accent-green)"
  }
];

export const BOARD_THEMES = [
  {
    id: "classic",
    label: "Classique",
    lightSquare: "#f0d8b3",
    darkSquare: "#5b7946",
    boardShadow: "0 28px 80px rgba(0, 0, 0, 0.45)",
    frameBackground: "linear-gradient(180deg, rgba(255,255,255,0.06), rgba(9,12,16,0.18))",
    frameBorder: "rgba(255, 255, 255, 0.08)",
    panelGlow: "rgba(127, 166, 80, 0.18)",
    targetMarker: "radial-gradient(circle, rgba(255,255,255,.15) 18%, rgba(0,0,0,0) 22%)",
    selectedTarget: "radial-gradient(circle, rgba(118,150,86,.45) 0%, rgba(118,150,86,.85) 100%)",
    selectedOutline: "rgba(129, 182, 76, 0.8)"
  },
  {
    id: "sand",
    label: "Sable",
    lightSquare: "#ead7b5",
    darkSquare: "#a17853",
    boardShadow: "0 28px 80px rgba(68, 36, 14, 0.38)",
    frameBackground: "linear-gradient(180deg, rgba(255,214,153,0.08), rgba(31,19,12,0.26))",
    frameBorder: "rgba(240, 185, 94, 0.22)",
    panelGlow: "rgba(255, 185, 94, 0.16)",
    targetMarker: "radial-gradient(circle, rgba(255,240,214,.28) 18%, rgba(0,0,0,0) 22%)",
    selectedTarget: "radial-gradient(circle, rgba(255,185,94,.45) 0%, rgba(161,120,83,.85) 100%)",
    selectedOutline: "rgba(255, 185, 94, 0.82)"
  },
  {
    id: "slate",
    label: "Ardoise",
    lightSquare: "#c9d0d7",
    darkSquare: "#4f6478",
    boardShadow: "0 28px 80px rgba(20, 36, 49, 0.42)",
    frameBackground: "linear-gradient(180deg, rgba(91,168,255,0.1), rgba(10,17,26,0.3))",
    frameBorder: "rgba(91, 168, 255, 0.22)",
    panelGlow: "rgba(91, 168, 255, 0.16)",
    targetMarker: "radial-gradient(circle, rgba(255,255,255,.18) 18%, rgba(0,0,0,0) 22%)",
    selectedTarget: "radial-gradient(circle, rgba(91,168,255,.42) 0%, rgba(79,100,120,.86) 100%)",
    selectedOutline: "rgba(91, 168, 255, 0.82)"
  },
  {
    id: "midnight",
    label: "Minuit",
    lightSquare: "#a3adb9",
    darkSquare: "#1c2733",
    boardShadow: "0 28px 80px rgba(0, 0, 0, 0.55)",
    frameBackground: "linear-gradient(180deg, rgba(255,255,255,0.05), rgba(5,8,12,0.38))",
    frameBorder: "rgba(255, 255, 255, 0.12)",
    panelGlow: "rgba(255, 255, 255, 0.08)",
    targetMarker: "radial-gradient(circle, rgba(255,255,255,.22) 18%, rgba(0,0,0,0) 22%)",
    selectedTarget: "radial-gradient(circle, rgba(163,173,185,.42) 0%, rgba(28,39,51,.9) 100%)",
    selectedOutline: "rgba(220, 228, 235, 0.8)"
  }
];
