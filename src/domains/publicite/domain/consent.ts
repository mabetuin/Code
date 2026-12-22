/**
 * The site never collects consent itself (rule of the prompt: the owner
 * chooses a Google-certified platform). It only reads the platform's
 * signal through the IAB TCF v2.2 API (`__tcfapi`) and turns it into one
 * of three states. Anything unexpected counts as a refusal.
 */
export type ConsentState = "unknown" | "granted" | "denied";

/** Google's vendor id in the IAB Global Vendor List. */
export const GOOGLE_VENDOR_ID = 755;

type TcData = {
  eventStatus?: unknown;
  purpose?: { consents?: Record<string, unknown> };
  vendor?: { consents?: Record<string, unknown> };
};

export function consentFromTcData(data: unknown): ConsentState {
  if (!data || typeof data !== "object") return "unknown";
  const tc = data as TcData;
  if (tc.eventStatus !== "tcloaded" && tc.eventStatus !== "useractioncomplete")
    return "unknown";
  const storage = tc.purpose?.consents?.["1"] === true;
  const google = tc.vendor?.consents?.[String(GOOGLE_VENDOR_ID)] === true;
  return storage && google ? "granted" : "denied";
}
