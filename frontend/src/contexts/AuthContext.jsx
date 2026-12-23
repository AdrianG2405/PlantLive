import { useCallback, useEffect, useState } from "react";
import { authApi } from "../services/plantliveApi";
import { clearDraft } from "../utils/photoDraft";
import { AuthContext } from "./authStore";

const readToken = () => {
  try { return localStorage.getItem("plantlive-token"); } catch { return null; }
};
const saveToken = (token) => {
  try { localStorage.setItem("plantlive-token", token); } catch { /* Storage may be unavailable in private mode. */ }
};
const clearToken = () => {
  try {
    // También se borra la copia local del jardín: puede ser un móvil compartido.
    Object.keys(localStorage)
      .filter((key) => key === "plantlive-token" || key === "plantlive-user" || key.startsWith("plantlive-garden-"))
      .forEach((key) => localStorage.removeItem(key));
  } catch { /* Nothing else to clear. */ }
};
const readUser = () => {
  try { return readToken() ? JSON.parse(localStorage.getItem("plantlive-user")) : null; } catch { return null; }
};
const saveUser = (user) => {
  try { localStorage.setItem("plantlive-user", JSON.stringify(user)); } catch { /* Solo afecta al modo sin conexión. */ }
};

export function AuthProvider({ children }) {
  const [user, setUser] = useState(readUser);
  const [loading, setLoading] = useState(() => Boolean(readToken()) && !readUser());

  useEffect(() => {
    let timer;
    const expire = () => { clearToken(); setUser(null); setLoading(false); };
    // Sin conexión o con el servidor arrancando se conserva la sesión y se reintenta.
    const verify = (attempt = 0) => {
      window.clearTimeout(timer);
      if (!readToken()) return;
      authApi.me()
        .then((current) => { saveUser(current); setUser(current); setLoading(false); })
        .catch((error) => {
          if (error.status === 401) return;
          setLoading(false);
          if (attempt < 3) timer = window.setTimeout(() => verify(attempt + 1), 5000 * (attempt + 1));
        });
    };
    const retry = () => verify();
    window.addEventListener("plantlive:session-expired", expire);
    window.addEventListener("online", retry);
    verify();
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("plantlive:session-expired", expire);
      window.removeEventListener("online", retry);
    };
  }, []);

  const authenticate = async (mode, values) => {
    const data = await authApi[mode](values);
    if (data.verificationRequired) return data;
    saveToken(data.token);
    saveUser(data.user);
    setUser(data.user);
    return data;
  };
  const acceptAuthentication = useCallback((data) => {
    saveToken(data.token);
    saveUser(data.user);
    setUser(data.user);
  }, []);
  const logout = async () => {
    try { await authApi.logout(); } catch { /* La sesión puede haber sido revocada en otro dispositivo. */ } finally {
      clearToken();
      clearDraft();
      setUser(null);
    }
  };
  const refreshUser = useCallback(async () => {
    const current = await authApi.me();
    setUser(current);
    return current;
  }, []);
  return <AuthContext.Provider value={{ user, loading, authenticate, acceptAuthentication, logout, refreshUser, clearSession: clearToken }}>{children}</AuthContext.Provider>;
}
