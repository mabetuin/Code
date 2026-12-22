"use client";

import { useEffect } from "react";

/** Registers public/sw.js in the production build only (it would fight hot reload). */
export function ServiceWorker({ enabled }: { enabled: boolean }) {
  useEffect(() => {
    if (!enabled || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch((error: unknown) => {
      console.warn("Service worker non enregistré", error);
    });
  }, [enabled]);
  return null;
}
