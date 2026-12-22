"use client";

import { consentFromTcData, type ConsentState } from "../domain/consent";

/**
 * Browser side of the consent interface. The platform (CMP) chosen by the
 * owner is loaded from its own address and exposes the IAB TCF v2.2 API;
 * this store only listens to it. Nothing is loaded on a page without an
 * eligible ad slot.
 */
type TcfApi = (
  command: string,
  version: number,
  callback: (data: unknown, success: boolean) => void,
) => void;

declare global {
  interface Window {
    __tcfapi?: TcfApi;
  }
}

let state: ConsentState = "unknown";
let started = false;
const listeners = new Set<() => void>();

function set(next: ConsentState) {
  if (next === state) return;
  state = next;
  for (const l of listeners) l();
}

function listen(attempt = 0) {
  if (typeof window.__tcfapi === "function") {
    window.__tcfapi("addEventListener", 2, (data, success) =>
      set(success ? consentFromTcData(data) : "denied"),
    );
    return;
  }
  // The platform defines its API once its script has run; give up after 10 s.
  if (attempt < 50) window.setTimeout(() => listen(attempt + 1), 200);
}

/** Loads the consent platform once, then follows its signal. */
export function startConsent(scriptUrl: string) {
  if (started) return;
  started = true;
  const script = document.createElement("script");
  script.src = scriptUrl;
  script.async = true;
  document.head.appendChild(script);
  listen();
}

export function subscribeConsent(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const readConsent = (): ConsentState => state;
export const serverConsent = (): ConsentState => "unknown";

/**
 * Opens the platform's choice screen again, so a choice can always be
 * changed (F39). TCF defines no standard command for this: the one used
 * here ("displayConsentUi") must be checked against the chosen platform.
 */
export function openConsentChoices() {
  window.__tcfapi?.("displayConsentUi", 2, () => {});
}
