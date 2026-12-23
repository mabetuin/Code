import { getDb } from "@/db/client";
import { adsMayRun } from "../domain/policy";
import { loadSettings } from "./ads-repository";

/**
 * Whether the security headers may open frames and requests to the ad
 * provider (D79). Read by the proxy on every page, so cached for 30 s; saving
 * the settings in the back-office forgets the cached value at once. The ads
 * themselves are still decided per request from the database.
 */
const TTL_MS = 30_000;
let cached: { value: boolean; at: number } | undefined;

export async function adsMayRunCached(now = Date.now()): Promise<boolean> {
  if (cached && now - cached.at < TTL_MS) return cached.value;
  try {
    const value = adsMayRun(await loadSettings(getDb()));
    cached = { value, at: now };
    return value;
  } catch {
    // Database unreachable: the strict policy is the safe default.
    return false;
  }
}

export function forgetAdsCspCache() {
  cached = undefined;
}
