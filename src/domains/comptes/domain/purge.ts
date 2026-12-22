/**
 * Inactive accounts are deleted after 24 months, with 30 days' notice by
 * e-mail (specification §8). An account without an e-mail address cannot be
 * warned: it is deleted after 24 months (the rule is shown when it is
 * created). An account still waiting for parental consent after 30 days is
 * deleted too.
 */
export const INACTIVITY_MONTHS = 24;
export const NOTICE_DAYS = 30;
export const CONSENT_WAIT_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;

export type PurgeSubject = {
  createdAt: Date;
  lastActiveAt: Date;
  purgeNoticeAt: Date | null;
  hasEmail: boolean;
  parentalConsent: "not_required" | "pending" | "granted";
};

export type PurgeDecision =
  | { action: "none" }
  | { action: "wait" }
  | { action: "clear_notice" }
  | { action: "notify"; deleteAfter: Date }
  | { action: "delete"; reason: "inactive" | "consent_missing" };

/** Same day of month, or the last day of a shorter month (UTC). */
export function addMonths(date: Date, months: number): Date {
  const result = new Date(date.getTime());
  const day = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(
    Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0),
  ).getUTCDate();
  result.setUTCDate(Math.min(day, lastDay));
  return result;
}

export function purgeDecision(s: PurgeSubject, now: Date): PurgeDecision {
  const t = now.getTime();
  if (
    s.parentalConsent === "pending" &&
    t >= s.createdAt.getTime() + CONSENT_WAIT_DAYS * DAY
  )
    return { action: "delete", reason: "consent_missing" };

  if (s.purgeNoticeAt && s.lastActiveAt > s.purgeNoticeAt)
    return { action: "clear_notice" };

  const deadline = addMonths(s.lastActiveAt, INACTIVITY_MONTHS).getTime();
  if (!s.hasEmail)
    return t >= deadline
      ? { action: "delete", reason: "inactive" }
      : { action: "none" };

  if (s.purgeNoticeAt) {
    const noticeOver = t >= s.purgeNoticeAt.getTime() + NOTICE_DAYS * DAY;
    return noticeOver && t >= deadline
      ? { action: "delete", reason: "inactive" }
      : { action: "wait" };
  }

  if (t >= deadline - NOTICE_DAYS * DAY)
    return {
      action: "notify",
      deleteAfter: new Date(Math.max(deadline, t + NOTICE_DAYS * DAY)),
    };
  return { action: "none" };
}
