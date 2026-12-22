import { z } from "zod";
import { isCountryCode } from "@/domains/regles/domain/countries";
import { routing } from "@/i18n/routing";
import { can, scopeOfCountry, type Grant } from "./roles";

/**
 * F25: any visitor may report an error, without an account. The report is
 * followed with a token given once to the visitor; no address is asked.
 */
export const REPORT_CATEGORIES = [
  "rule",
  "translation",
  "question",
  "accessibility",
  "other",
] as const;
export const REPORT_STATUSES = [
  "received",
  "in_progress",
  "fixed",
  "rejected",
] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const MAX_REPORTS_PER_SOURCE_PER_HOUR = 5;
export const MAX_REPORTS_PER_HOUR = 200;
export const MESSAGE_MAX = 2000;

const LOCALE_PATH = new RegExp(
  `^/(${routing.locales.join("|")})(/[a-z0-9-]+)*/?$`,
);

export const reportInputSchema = z.object({
  pagePath: z.string().max(300).regex(LOCALE_PATH),
  category: z.enum(REPORT_CATEGORIES),
  message: z.string().trim().min(10).max(MESSAGE_MAX),
  /** Hidden field left empty by people, filled by some robots. */
  website: z.string().max(0).optional(),
});
export type ReportInput = z.infer<typeof reportInputSchema>;

export function scopeOfPage(pagePath: string): {
  locale: string;
  country: string | null;
} {
  const [locale = "", second = ""] = pagePath.split("/").filter(Boolean);
  return { locale, country: isCountryCode(second) ? second : null };
}

export function rateDecision(recent: {
  fromSource: number;
  total: number;
}): "ok" | "too_many" | "busy" {
  if (recent.total >= MAX_REPORTS_PER_HOUR) return "busy";
  if (recent.fromSource >= MAX_REPORTS_PER_SOURCE_PER_HOUR) return "too_many";
  return "ok";
}

export function canRespond(
  grants: readonly Grant[],
  country: string | null,
): boolean {
  const scope = scopeOfCountry(country);
  return (
    can(grants, "expert", { country: scope }) ||
    can(grants, "author", { country: scope })
  );
}

const NEXT: Record<ReportStatus, readonly ReportStatus[]> = {
  received: ["in_progress", "fixed", "rejected"],
  in_progress: ["fixed", "rejected"],
  fixed: ["in_progress"],
  rejected: ["in_progress"],
};

/** A closed report (fixed, rejected) always carries a public answer. */
export function checkReportUpdate(
  from: ReportStatus,
  to: ReportStatus,
  answer: string,
): "invalid_transition" | "answer_required" | null {
  if (!NEXT[from].includes(to)) return "invalid_transition";
  if ((to === "fixed" || to === "rejected") && answer.trim() === "")
    return "answer_required";
  return null;
}

export const REPORT_STATUS_LABELS: Record<ReportStatus, string> = {
  received: "Reçu",
  in_progress: "En cours",
  fixed: "Corrigé",
  rejected: "Non retenu",
};

export const CATEGORY_LABELS: Record<
  (typeof REPORT_CATEGORIES)[number],
  string
> = {
  rule: "Règle",
  translation: "Traduction",
  question: "Question",
  accessibility: "Accessibilité",
  other: "Autre",
};
