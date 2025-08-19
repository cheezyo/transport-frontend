import React, { createContext, useContext, useState } from "react";

type AuthCtx = {
  token: string | null;
  refresh: string | null;
  login: (u: string, p: string) => Promise<boolean>;
  logout: () => void;
};

const Ctx = createContext<AuthCtx | null>(null);

// Les base-URL fra .env (uten trailing slash)
const BASE = import.meta.env.VITE_API_BASE || "";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem("access_token"),
  );
  const [refresh, setRefresh] = useState<string | null>(() =>
    localStorage.getItem("refresh_token"),
  );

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
      return true;
    } catch {
      return false;
    }
  };

  const logout = () => {
    setToken(null);
    setRefresh(null);
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    window.location.href = "/login";
  };

  return (
    <Ctx.Provider value={{ token, refresh, login, logout }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used within AuthProvider");
  return v;
}
