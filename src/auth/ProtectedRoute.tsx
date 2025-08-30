// src/auth/Protected.tsx
import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthProvider";

export default function Protected({ children }: { children: React.ReactNode }) {
  const { token, ready } = useAuth();
  const loc = useLocation();

  if (!ready) return <div className="p-6 text-sm text-gray-500">Laster…</div>;
  if (!token) return <Navigate to="/login" replace state={{ from: loc }} />;
  return <>{children}</>;
}
