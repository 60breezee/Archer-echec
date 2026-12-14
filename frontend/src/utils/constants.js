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
    accent: "#E8B65A",
    pieces: ["wP", "bP"]
  },
  {
    id: GAME_MODES.AI,
    title: "Contre l’IA",
    subtitle: "Stockfish avec difficulté réglable",
    accent: "#E8B65A",
    pieces: ["bN"]
  },
  {
    id: GAME_MODES.ONLINE,
    title: "En ligne",
    subtitle: "Matchmaking, temps réel, ELO et chat",
    accent: "#E8B65A",
    pieces: ["wR", "bR"]
  }
];

// Veinage du bois : SVG généré (aucune image externe), étiré dans le sens horizontal.
function woodGrain([r, g, b], seed) {
  const svg =
    "<svg xmlns='http://www.w3.org/2000/svg' width='1024' height='1024'><filter id='g' x='0' y='0' width='100%' height='100%'>" +
    "<feTurbulence type='fractalNoise' baseFrequency='0.005 0.11' numOctaves='3' seed='" + seed + "'/>" +
    "<feColorMatrix values='0 0 0 0 " + r + " 0 0 0 0 " + g + " 0 0 0 0 " + b + " 1.0 0 0 0 -0.34'/></filter>" +
    "<rect width='100%' height='100%' filter='url(#g)'/></svg>";
  return "url(\"data:image/svg+xml," + encodeURIComponent(svg) + "\")";
}

export const BOARD_THEMES = [
  {
    id: "classic",
    label: "Buis et noyer",
    lightSquare: "#EBCB93",
    darkSquare: "#8F5C37",
    boardShadow: "0 0 0 3px rgba(26, 14, 7, 0.9), 0 0 18px rgba(0, 0, 0, 0.45)",
    frameBackground: "transparent",
    frameBorder: "transparent",
    panelGlow: "transparent",
    grain: woodGrain([0.28, 0.14, 0.05], 7),
    lastMove: "rgba(244, 196, 88, 0.5)",
    selected: "rgba(244, 196, 88, 0.62)",
    selectedOutline: "#F4C458",
    targetMarker: "radial-gradient(circle, rgba(34, 18, 8, 0.55) 0 15%, transparent 17%)",
    captureMarker: "radial-gradient(circle, transparent 0 62%, rgba(34, 18, 8, 0.6) 64% 80%, transparent 82%)",
    check: "radial-gradient(circle, rgba(201, 71, 43, 1) 0%, rgba(201, 71, 43, 0.6) 46%, rgba(201, 71, 43, 0) 74%)",
    radius: "3px",
    animation: 260,
    notation: { fontFamily: "'Figtree Variable', sans-serif", fontSize: "11px", fontWeight: 700 }
  },
  {
    id: "maple",
    label: "Érable et ébène",
    lightSquare: "#EEDDB5",
    darkSquare: "#4B3427",
    boardShadow: "0 0 0 3px rgba(26, 14, 7, 0.9), 0 0 18px rgba(0, 0, 0, 0.45)",
    frameBackground: "transparent",
    frameBorder: "transparent",
    panelGlow: "transparent",
    grain: woodGrain([0.22, 0.12, 0.05], 11),
    lastMove: "rgba(244, 196, 88, 0.5)",
    selected: "rgba(244, 196, 88, 0.62)",
    selectedOutline: "#F4C458",
    targetMarker: "radial-gradient(circle, rgba(34, 18, 8, 0.55) 0 15%, transparent 17%)",
    captureMarker: "radial-gradient(circle, transparent 0 62%, rgba(34, 18, 8, 0.6) 64% 80%, transparent 82%)",
    check: "radial-gradient(circle, rgba(201, 71, 43, 1) 0%, rgba(201, 71, 43, 0.6) 46%, rgba(201, 71, 43, 0) 74%)",
    radius: "3px",
    animation: 260,
    notation: { fontFamily: "'Figtree Variable', sans-serif", fontSize: "11px", fontWeight: 700 }
  },
  {
    id: "oak",
    label: "Chêne",
    lightSquare: "#DDBC8C",
    darkSquare: "#A57C4F",
    boardShadow: "0 0 0 3px rgba(26, 14, 7, 0.9), 0 0 18px rgba(0, 0, 0, 0.45)",
    frameBackground: "transparent",
    frameBorder: "transparent",
    panelGlow: "transparent",
    grain: woodGrain([0.30, 0.17, 0.07], 3),
    lastMove: "rgba(244, 196, 88, 0.5)",
    selected: "rgba(244, 196, 88, 0.62)",
    selectedOutline: "#F4C458",
    targetMarker: "radial-gradient(circle, rgba(34, 18, 8, 0.55) 0 15%, transparent 17%)",
    captureMarker: "radial-gradient(circle, transparent 0 62%, rgba(34, 18, 8, 0.6) 64% 80%, transparent 82%)",
    check: "radial-gradient(circle, rgba(201, 71, 43, 1) 0%, rgba(201, 71, 43, 0.6) 46%, rgba(201, 71, 43, 0) 74%)",
    radius: "3px",
    animation: 260,
    notation: { fontFamily: "'Figtree Variable', sans-serif", fontSize: "11px", fontWeight: 700 }
  },
  {
    id: "felt",
    label: "Feutre",
    lightSquare: "#D6DCBE",
    darkSquare: "#557A5F",
    boardShadow: "0 0 0 3px rgba(26, 14, 7, 0.9), 0 0 18px rgba(0, 0, 0, 0.45)",
    frameBackground: "transparent",
    frameBorder: "transparent",
    panelGlow: "transparent",
    grain: woodGrain([0.12, 0.18, 0.09], 19),
    lastMove: "rgba(244, 196, 88, 0.5)",
    selected: "rgba(244, 196, 88, 0.62)",
    selectedOutline: "#F4C458",
    targetMarker: "radial-gradient(circle, rgba(34, 18, 8, 0.55) 0 15%, transparent 17%)",
    captureMarker: "radial-gradient(circle, transparent 0 62%, rgba(34, 18, 8, 0.6) 64% 80%, transparent 82%)",
    check: "radial-gradient(circle, rgba(201, 71, 43, 1) 0%, rgba(201, 71, 43, 0.6) 46%, rgba(201, 71, 43, 0) 74%)",
    radius: "3px",
    animation: 260,
    notation: { fontFamily: "'Figtree Variable', sans-serif", fontSize: "11px", fontWeight: 700 }
  }
];
