/**
 * Sign-in links sent by e-mail (F12), and the parental consent links (F13).
 * The token itself is never stored: only its hash.
 */
export const LINK_TTL_MS = 15 * 60 * 1000;
export const MAX_LINKS_PER_HOUR = 5;
/** A parent has 7 days to answer; the learner may send a new request. */
export const CONSENT_LINK_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const MAX_CONSENT_REQUESTS_PER_DAY = 3;
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
/** Activity is recorded at most once an hour (it also renews the session). */
export const TOUCH_INTERVAL_MS = 60 * 60 * 1000;

export type LinkState = "valid" | "expired" | "used";

export function linkState(
  link: { expiresAt: Date; usedAt: Date | null },
  now: Date,
): LinkState {
  if (link.usedAt) return "used";
  return link.expiresAt.getTime() > now.getTime() ? "valid" : "expired";
}

export function canRequestLink(sentLastHour: number): boolean {
  return sentLastHour < MAX_LINKS_PER_HOUR;
}

export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}
