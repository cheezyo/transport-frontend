// src/auth/useAuthFetch.ts
import { useAuth } from "./AuthProvider";
const BASE = import.meta.env.VITE_API_BASE || "";

export function useAuthFetch() {
  const { token } = useAuth();
  return (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url =
      typeof input === "string" && input.startsWith("/") ? BASE + input : input;
    return fetch(url, {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init.headers || {}),
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  };
}
