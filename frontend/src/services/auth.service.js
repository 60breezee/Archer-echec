import { apiRequest } from "./api";

export function register(payload) {
  return apiRequest("/auth/register", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function login(payload) {
  return apiRequest("/auth/login", {
    method: "POST",
    body: JSON.stringify(payload)
  });
}

export function getCurrentUser() {
  return apiRequest("/auth/me");
}

export function getDashboard() {
  return apiRequest("/users/dashboard");
}

export function updateProfile(payload) {
  return apiRequest("/users/me", {
    method: "PATCH",
    body: JSON.stringify(payload)
  });
}
