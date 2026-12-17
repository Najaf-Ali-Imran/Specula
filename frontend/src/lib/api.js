const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

function notifyAuthChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("specula-auth-change"));
  }
}

export function getToken() {
  if (typeof window === "undefined") return "";
  return localStorage.getItem("specula_token") || "";
}

export function setToken(token) {
  if (typeof window !== "undefined") {
    localStorage.setItem("specula_token", token);
    notifyAuthChange();
  }
}

export function clearToken() {
  if (typeof window !== "undefined") {
    localStorage.removeItem("specula_token");
    notifyAuthChange();
  }
}

export async function apiFetch(path, opts = {}) {
  const token = getToken();
  const headers = { ...(opts.headers || {}) };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  if (opts.body && !(opts.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(`${API_URL}${path}`, {
    ...opts,
    headers,
  });

  if (res.status === 401 && token) {
    clearToken();
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = typeof data.detail === "string" ? data.detail : "Request failed";
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return data;
}
