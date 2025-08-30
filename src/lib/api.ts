// src/lib/api.ts
export async function expectJson<T = any>(res: Response): Promise<T> {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(text || `HTTP ${res.status}`);
  }
}

function buildUrl(path: string): string {
  // Bruk absolutte URL-er som de er
  if (path.startsWith("http://") || path.startsWith("https://")) return path;

  // Støtt dev-proxy (ingen base) eller VITE_API_BASE i prod/test
  const base = import.meta.env.VITE_API_BASE || "";
  if (!base) return path; // dev-proxy: /api/... går rett gjennom

  // join base + path uten dobbel/ingen slash
  return `${base.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem("access_token");
  const headers = new Headers(init.headers || {});
  headers.set("Accept", "application/json");
  if (!headers.has("Content-Type") && !(init.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const url = buildUrl(path);
  const res = await fetch(url, { ...init, headers });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }
  // Bruk expectJson for å få bedre feilmelding hvis body ikke er gyldig JSON
  return expectJson<T>(res);
}
