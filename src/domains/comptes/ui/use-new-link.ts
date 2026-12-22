"use client";

import { useEffect } from "react";

/**
 * A second e-mail link opened in the same tab only changes the address
 * fragment (#token=…): the page is reloaded to read the new token.
 */
export function useReloadOnNewLink() {
  useEffect(() => {
    const reload = () => window.location.reload();
    window.addEventListener("hashchange", reload);
    return () => window.removeEventListener("hashchange", reload);
  }, []);
}
