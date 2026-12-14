import { defineConfig, devices } from "@playwright/test";

// Bout en bout RÉEL : backend local sur MongoDB en mémoire + frontend buildé (vite preview).
// Aucune donnée de production n’est touchée.
const API = "http://127.0.0.1:5055";
const chrome = process.env.PW_CHROME_PATH;

export default defineConfig({
  testDir: "./e2e",
  timeout: 90000,
  expect: { timeout: 15000 },
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://127.0.0.1:4173",
    trace: "retain-on-failure",
    launchOptions: chrome ? { executablePath: chrome, args: ["--no-sandbox"] } : {}
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "npm --prefix ../backend run dev:memory",
      url: API + "/api/health",
      reuseExistingServer: true,
      timeout: 120000,
      env: { PORT: "5055" }
    },
    {
      command:
        "VITE_API_URL=" + API + "/api VITE_SOCKET_URL=" + API + " npx vite build --outDir dist-e2e --emptyOutDir && npx vite preview --outDir dist-e2e --host 127.0.0.1 --port 4173 --strictPort",
      url: "http://127.0.0.1:4173",
      reuseExistingServer: true,
      timeout: 120000
    }
  ]
});
