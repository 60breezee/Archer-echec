import { apiRequest } from "./api";

export function createGame(payload) {
  return apiRequest("/games", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function getGame(gameId) {
  return apiRequest(`/games/${gameId}`);
}

export function playMove(gameId, payload) {
  return apiRequest(`/games/${gameId}/move`, {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function requestAiMove(gameId) {
  return apiRequest(`/games/${gameId}/ai-move`, {
    method: "POST"
  });
}

export function resignGame(gameId) {
  return apiRequest(`/games/${gameId}/resign`, {
    method: "POST"
  });
}
