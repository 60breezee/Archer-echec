import { apiRequest } from "./api";

export function createGame(payload) {
  return apiRequest("/games", { method: "POST", body: JSON.stringify(payload) });
}

export function getGame(gameId) {
  return apiRequest("/games/" + encodeURIComponent(gameId));
}

export function playMove(gameId, payload) {
  return apiRequest("/games/" + encodeURIComponent(gameId) + "/move", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function requestAiMove(gameId) {
  return apiRequest("/games/" + encodeURIComponent(gameId) + "/ai-move", {
    method: "POST",
    timeoutMs: 30000
  });
}

export function resignGame(gameId) {
  return apiRequest("/games/" + encodeURIComponent(gameId) + "/resign", { method: "POST" });
}
