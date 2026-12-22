"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { PILOT_COUNTRIES } from "@/domains/regles/domain/countries";
import { deckKey, readDeck } from "@/domains/entrainement/ui/review-store";
import {
  PREFS_KEY,
  STORE_EVENT,
  examsKey,
  notifyStores,
  progressKey,
  readExams,
  readPrefs,
  readProgress,
} from "@/domains/simulation/ui/progress-store";
import { progressResponse } from "@/api/contract";

/**
 * F14 with an account: this browser's copy of a country's progress is merged
 * with the account's after each change and when the network comes back.
 * Learning never waits for the server: without a network, nothing is lost.
 */
const ACCOUNT_KEY = "code-route:account:v1";
const DEBOUNCE_MS = 1500;

export type SyncState =
  "local" | "syncing" | "synced" | "offline" | "pending_consent";

export function markSignedIn(signedIn: boolean) {
  if (signedIn) window.localStorage.setItem(ACCOUNT_KEY, "1");
  else window.localStorage.removeItem(ACCOUNT_KEY);
  notifyStores();
}

function signedInNow(): boolean {
  return window.localStorage.getItem(ACCOUNT_KEY) === "1";
}

function subscribe(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(STORE_EVENT, listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(STORE_EVENT, listener);
  };
}

/** Whether this browser was signed in to an account (no request made). */
export function useSignedIn(): boolean {
  return useSyncExternalStore(subscribe, signedInNow, () => false);
}

export async function syncCountry(country: string): Promise<SyncState> {
  if (!signedInNow()) return "local";
  const prefs = readPrefs();
  let response: Response;
  try {
    response = await fetch(`/api/v1/progress/${country}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        snapshot: {
          entries: readProgress(country),
          deck: readDeck(country),
          exams: readExams(country),
        },
        ...(prefs.at > 0 ? { prefs } : {}),
      }),
    });
  } catch {
    return "offline";
  }
  if (response.status === 401) {
    markSignedIn(false);
    return "local";
  }
  if (response.status === 403) return "pending_consent";
  if (!response.ok) return "offline";
  const merged = progressResponse.safeParse(await response.json());
  if (!merged.success) return "offline";
  const { snapshot, prefs: serverPrefs } = merged.data;
  window.localStorage.setItem(
    progressKey(country),
    JSON.stringify(snapshot.entries),
  );
  window.localStorage.setItem(deckKey(country), JSON.stringify(snapshot.deck));
  window.localStorage.setItem(
    examsKey(country),
    JSON.stringify(snapshot.exams),
  );
  if (serverPrefs && serverPrefs.at > prefs.at)
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(serverPrefs));
  notifyStores();
  return "synced";
}

/**
 * Right after signing in: every country practised in this browser. The
 * others are fetched when their pages are opened.
 */
export async function syncEverything(): Promise<void> {
  for (const country of PILOT_COUNTRIES) {
    const local =
      readProgress(country).length > 0 ||
      readExams(country).length > 0 ||
      Object.keys(readDeck(country)).length > 0;
    if (local) await syncCountry(country);
  }
}

/** Keeps one country in step with the account while its pages are open. */
export function useAccountSync(country: string): SyncState {
  const signedIn = useSignedIn();
  const [state, setState] = useState<SyncState>("local");

  useEffect(() => {
    if (!signedIn) return;
    let timer: number | undefined;
    let cancelled = false;
    const run = () => {
      setState("syncing");
      void syncCountry(country).then((s) => {
        if (!cancelled) setState(s);
      });
    };
    const onChange = (event: Event) => {
      const detail = (
        event as CustomEvent<{ country?: string; sync?: boolean }>
      ).detail;
      if (!detail?.sync) return;
      if (detail.country && detail.country !== country) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(run, DEBOUNCE_MS);
    };
    timer = window.setTimeout(run, 0);
    window.addEventListener(STORE_EVENT, onChange);
    window.addEventListener("online", run);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.removeEventListener(STORE_EVENT, onChange);
      window.removeEventListener("online", run);
    };
  }, [country, signedIn]);

  return signedIn ? state : "local";
}
