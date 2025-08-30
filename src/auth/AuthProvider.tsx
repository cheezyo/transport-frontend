import React, { createContext, useContext, useEffect, useState } from "react";

type User = {
  id: number | string | null;
  username?: string | null;
  email?: string | null;
  name?: string | null;
};

type AuthCtx = {
  token: string | null;
  refresh: string | null;
  user: User | null;
  login: (u: string, p: string) => Promise<boolean>;
  logout: () => void;
  isAuthenticated: boolean;
  ready: boolean;
  refreshMe: () => Promise<void>;
};

const Ctx = createContext<AuthCtx | null>(null);

// Konfigurerbare stier
const BASE = import.meta.env.VITE_API_BASE || ""; // tom i dev hvis du bruker Vite-proxy
const ME_PATH = "/api/auth/me/"; // endre hvis backend har annen sti

// Base64url safe decode
function b64urlDecode(s: string) {
  try {
    const p = s.replace(/-/g, "+").replace(/_/g, "/");
    const pad = p.length % 4 ? p + "=".repeat(4 - (p.length % 4)) : p;
    return decodeURIComponent(escape(atob(pad)));
  } catch {
    return "";
  }
}

function decodeJwt(token: string): any | null {
  try {
    const [, payload] = token.split(".");
    return JSON.parse(b64urlDecode(payload));
  } catch {
    return null;
  }
}

function normalizeUser(raw: any): User {
  if (!raw || typeof raw !== "object") return { id: null };
  const id = raw.id ?? raw.pk ?? raw.user_id ?? raw.sub ?? null;
  const username =
    raw.username ?? raw.user?.username ?? raw.preferred_username ?? null;
  const email = raw.email ?? raw.user?.email ?? null;
  const name =
    raw.name ??
    raw.full_name ??
    ([raw.first_name, raw.last_name].filter(Boolean).join(" ").trim() || null);
  return { id, username, email, name };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem("access_token"),
  );
  const [refresh, setRefresh] = useState<string | null>(() =>
    localStorage.getItem("refresh_token"),
  );
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  const refreshMe = async () => {
    if (!token) {
      setUser(null);
      return;
    }
    try {
      const res = await fetch(BASE + ME_PATH, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        // Fallback: prøv å sette user fra JWT-claims hvis mulig
        const claims = decodeJwt(token);
        if (claims) setUser(normalizeUser(claims));
        return;
      }
      const data = await res.json();
      setUser(normalizeUser(data));
    } catch {
      // Nettverksfeil → fallback fra JWT om mulig
      const claims = decodeJwt(token);
      if (claims) setUser(normalizeUser(claims));
    }
  };

  // Init: når vi har token → hent /me (eller fallback)
  useEffect(() => {
    (async () => {
      if (token) await refreshMe();
      setReady(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const login = async (username: string, password: string) => {
    try {
      const res = await fetch(BASE + "/api/auth/token/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (!res.ok) return false;
      const data = await res.json();

      setToken(data.access);
      setRefresh(data.refresh);
      localStorage.setItem("access_token", data.access);
      localStorage.setItem("refresh_token", data.refresh);

      // Hent /me, ellers fallback til token-claims
      try {
        const meRes = await fetch(BASE + ME_PATH, {
          headers: { Authorization: `Bearer ${data.access}` },
        });
        if (meRes.ok) {
          const me = await meRes.json();
          setUser(normalizeUser(me));
        } else {
          const claims = decodeJwt(data.access);
          if (claims) setUser(normalizeUser(claims));
        }
      } catch {
        const claims = decodeJwt(data.access);
        if (claims) setUser(normalizeUser(claims));
      }

      return true;
    } catch {
      return false;
    }
  };

  const logout = () => {
    setToken(null);
    setRefresh(null);
    setUser(null);
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    window.location.href = "/login";
  };

  return (
    <Ctx.Provider
      value={{
        token,
        refresh,
        user,
        login,
        logout,
        isAuthenticated: !!token,
        ready,
        refreshMe,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used within AuthProvider");
  return v;
}
