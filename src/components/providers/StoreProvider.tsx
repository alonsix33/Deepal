"use client";

import { useEffect } from "react";
import { useStore } from "@/store/useStore";
import { registerServiceWorker } from "@/lib/serviceWorker";

const STALE_MS = 5 * 60 * 1000;

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const initializeFromAPI = useStore((s) => s.initializeFromAPI);

  useEffect(() => {
    // Primero lo guardado en el dispositivo (pinta al instante), luego la API
    void Promise.resolve(useStore.persist.rehydrate()).then(() => initializeFromAPI());
    registerServiceWorker();

    // Una PWA instalada en iOS puede seguir viva por días: al volver al
    // frente o recuperar la red, se vuelve a sincronizar sin recargar.
    const resync = () => {
      if (document.visibilityState !== "visible") return;
      const last = useStore.getState().lastSyncedAt ?? 0;
      if (Date.now() - last > STALE_MS) initializeFromAPI(true);
    };
    const online = () => initializeFromAPI(true);
    document.addEventListener("visibilitychange", resync);
    window.addEventListener("online", online);
    return () => {
      document.removeEventListener("visibilitychange", resync);
      window.removeEventListener("online", online);
    };
  }, [initializeFromAPI]);

  return <>{children}</>;
}
