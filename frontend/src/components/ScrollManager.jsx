import { useEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

// Cada página nueva se abre por arriba; al volver atrás se respeta la posición del navegador.
export function ScrollManager() {
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();
  useEffect(() => {
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "instant" });
      return;
    }
    if (navigationType !== "POP") window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname, hash, navigationType]);
  return null;
}
