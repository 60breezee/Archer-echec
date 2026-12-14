import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Bibliothèques regroupées par usage : meilleur cache navigateur entre deux déploiements.
const VENDOR_GROUPS = [
  ["vendor-react", ["react", "react-dom", "react-router", "react-router-dom", "scheduler"]],
  ["vendor-board", ["react-chessboard", "react-dnd", "react-dnd-html5-backend", "react-dnd-touch-backend", "dnd-core", "chess.js"]],
  ["vendor-motion", ["framer-motion", "motion-dom", "motion-utils"]],
  ["vendor-realtime", ["socket.io-client", "engine.io-client", "socket.io-parser", "engine.io-parser", "@socket.io"]]
];

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) {
            return undefined;
          }
          const match = VENDOR_GROUPS.find(([, packages]) =>
            packages.some((name) => id.includes("/node_modules/" + name + "/"))
          );
          return match ? match[0] : "vendor";
        }
      }
    }
  }
});
