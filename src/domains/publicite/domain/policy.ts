import { z } from "zod";

/**
 * Advertising policy (specification §6, F37 to F41). Pure: the server
 * decides for each slot whether an ad may be requested at all, before any
 * script is loaded; the consent platform's answer is then read in the
 * browser (consent.ts).
 */
export const PAGE_TYPES = [
  "home",
  "travel",
  "signs",
  "lesson",
  "scene",
  "exam",
  "practice",
  "account",
  "parental_consent",
  "other",
] as const;
export type PageType = (typeof PAGE_TYPES)[number];

/**
 * Information pages: two slots at most; home: one, at the bottom. Lessons,
 * scenes, mock exams (rule 6), practice, account and parental consent:
 * none. Any page not listed here has no slot.
 */
const SLOTS: Record<PageType, number> = {
  home: 1,
  travel: 2,
  signs: 2,
  lesson: 0,
  scene: 0,
  exam: 0,
  practice: 0,
  account: 0,
  parental_consent: 0,
  other: 0,
};

export function maxSlots(page: PageType): number {
  return SLOTS[page];
}

/** Excluded categories of the specification, to block in the ad account (F41). */
export const BLOCKED_CATEGORIES = [
  { code: "alcohol", label: "Alcool" },
  { code: "gambling", label: "Jeux d'argent" },
  { code: "tobacco", label: "Tabac et vapotage" },
  { code: "payday_loans", label: "Crédit rapide" },
  { code: "radar_detectors", label: "Détecteurs de radars" },
  { code: "licence_sales", label: "Vente de permis ou de résultats d'examen" },
] as const;
const CATEGORY_CODES = BLOCKED_CATEGORIES.map((c) => c.code) as [
  string,
  ...string[],
];

export const PROVIDERS = ["none", "adsense"] as const;
export const CMPS = ["none", "tcf"] as const;

export const settingsSchema = z.object({
  enabled: z.boolean(),
  provider: z.enum(PROVIDERS),
  /** Public AdSense publisher id, not a secret. */
  adsenseClient: z
    .string()
    .regex(/^ca-pub-\d{16}$/)
    .nullable(),
  cmp: z.enum(CMPS),
  /** Script of the certified consent platform chosen by the owner. */
  cmpScriptUrl: z.url({ protocol: /^https$/ }).nullable(),
  blockedCategories: z.array(z.enum(CATEGORY_CODES)),
});
export type AdSettings = z.infer<typeof settingsSchema>;

/** Nothing is loaded until the owner chooses a provider and a platform. */
export const DEFAULT_SETTINGS: AdSettings = {
  enabled: false,
  provider: "none",
  adsenseClient: null,
  cmp: "none",
  cmpScriptUrl: null,
  blockedCategories: BLOCKED_CATEGORIES.map((c) => c.code),
};

export const placementSchema = z.object({
  pageType: z.enum(PAGE_TYPES),
  slot: z.number().int().min(1).max(2),
  country: z
    .string()
    .regex(/^[a-z]{2}$/)
    .nullable(),
  locale: z
    .string()
    .regex(/^[a-z]{2}$/)
    .nullable(),
  /** AdSense ad unit (data-ad-slot). */
  adUnit: z
    .string()
    .regex(/^\d{10}$/)
    .nullable(),
  enabled: z.boolean(),
});
export type Placement = z.infer<typeof placementSchema>;

export type SlotWhere = {
  pageType: PageType;
  slot: number;
  country: string | null;
  locale: string;
};

function specificity(p: Placement): number {
  return (p.country ? 2 : 0) + (p.locale ? 1 : 0);
}

/** The most specific placement: country and language, country, language, all. */
export function placementFor(
  placements: readonly Placement[],
  where: SlotWhere,
): Placement | null {
  const matching = placements.filter(
    (p) =>
      p.pageType === where.pageType &&
      p.slot === where.slot &&
      (p.country === null || p.country === where.country) &&
      (p.locale === null || p.locale === where.locale),
  );
  matching.sort((a, b) => specificity(b) - specificity(a));
  return matching[0] ?? null;
}

export type AgeBand =
  "under_consent_age" | "minor_over_consent_age" | "adult" | "unknown";
export type Audience =
  { kind: "anonymous" } | { kind: "account"; ageBand: AgeBand };

/**
 * AdSense "tag for age treatment" (data-tag-for-age-treatment, read on
 * support.google.com/adsense/answer/9009582 on 2026-12-22; it replaces the
 * deprecated TFUA tag): 1 = child, the most restrictive, for an unknown
 * age; 0 for a declared adult. Null: declared minor, no ad at all.
 */
export function ageTreatmentFor(audience: Audience): 0 | 1 | null {
  if (audience.kind === "anonymous") return 1;
  if (audience.ageBand === "adult") return 0;
  if (audience.ageBand === "unknown") return 1;
  return null;
}

export type AdDecision =
  | {
      show: true;
      client: string;
      adUnit: string;
      ageTreatment: 0 | 1;
      cmpScriptUrl: string;
    }
  | {
      show: false;
      reason:
        | "disabled"
        | "provider_none"
        | "no_cmp"
        | "forbidden_page"
        | "no_placement"
        | "minor";
    };

/**
 * True when some page may show an ad: switch on, provider and consent platform
 * set. The security headers open third-party frames only then (D79).
 */
export function adsMayRun(settings: AdSettings): boolean {
  return (
    settings.enabled &&
    settings.provider !== "none" &&
    Boolean(settings.adsenseClient) &&
    settings.cmp !== "none" &&
    Boolean(settings.cmpScriptUrl)
  );
}

export function adDecision(input: {
  settings: AdSettings;
  placements: readonly Placement[];
  where: SlotWhere;
  audience: Audience;
}): AdDecision {
  const { settings, where } = input;
  if (!settings.enabled) return { show: false, reason: "disabled" };
  if (settings.provider === "none" || !settings.adsenseClient)
    return { show: false, reason: "provider_none" };
  if (settings.cmp === "none" || !settings.cmpScriptUrl)
    return { show: false, reason: "no_cmp" };
  if (where.slot > maxSlots(where.pageType))
    return { show: false, reason: "forbidden_page" };
  const ageTreatment = ageTreatmentFor(input.audience);
  if (ageTreatment === null) return { show: false, reason: "minor" };
  const placement = placementFor(input.placements, where);
  if (!placement?.enabled || !placement.adUnit)
    return { show: false, reason: "no_placement" };
  return {
    show: true,
    client: settings.adsenseClient,
    adUnit: placement.adUnit,
    ageTreatment,
    cmpScriptUrl: settings.cmpScriptUrl,
  };
}
