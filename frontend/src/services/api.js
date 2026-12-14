import { API_URL } from "../utils/constants";

const TOKEN_KEY = "archer_token";
const REQUEST_TIMEOUT_MS = 20000;

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Stockage indisponible (navigation privée stricte) : on reste en mémoire.
  }
}

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest(path, options = {}) {
  const token = getToken();
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };

  if (token) {
    headers.Authorization = "Bearer " + token;
  }

  // Le serveur gratuit peut mettre ~30 s à se réveiller : délai explicite plutôt qu’une attente infinie.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs || REQUEST_TIMEOUT_MS);

  let response;
  try {
    response = await fetch(API_URL + path, { ...options, headers, signal: controller.signal });
  } catch (error) {
    throw new ApiError(
      error.name === "AbortError"
        ? "Le serveur met trop de temps à répondre. Réessaie dans un instant."
        : "Impossible de joindre le serveur. Vérifie ta connexion.",
      0
    );
  } finally {
    clearTimeout(timer);
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    if (response.status === 429) {
      throw new ApiError(data.message || "Trop de tentatives, patiente quelques minutes.", 429);
    }
    throw new ApiError(data.message || "Une erreur est survenue.", response.status);
  }

  return data;
}
