"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, clearToken, getToken } from "../lib/api";

export function useAuth(requireAuth = false) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [token, setTok] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    function checkAuth() {
      const saved = getToken();
      setTok(saved);
      if (!saved) {
        setUser(null);
        setLoading(false);
        if (requireAuth) router.replace("/login");
        return;
      }

      apiFetch("/me")
        .then((u) => {
          setUser(u);
        })
        .catch(() => {
          clearToken();
          setTok("");
          setUser(null);
          if (requireAuth) router.replace("/login");
        })
        .finally(() => {
          setLoading(false);
        });
    }

    checkAuth();
    window.addEventListener("specula-auth-change", checkAuth);
    window.addEventListener("storage", checkAuth);
    return () => {
      window.removeEventListener("specula-auth-change", checkAuth);
      window.removeEventListener("storage", checkAuth);
    };
  }, [requireAuth, router]);

  function logout() {
    clearToken();
    setTok("");
    setUser(null);
    router.push("/login");
  }

  return { user, token, loading, logout };
}
