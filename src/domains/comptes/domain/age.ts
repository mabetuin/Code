/**
 * F13: parental consent by country of residence. GDPR article 8 sets 16 years
 * and lets each State lower it down to 13. The national value is a sourced
 * configuration (content/consent-ages.yaml); without a source, 16 applies.
 */
export const DEFAULT_CONSENT_AGE = 16;

/** Declared once at sign-up; "unknown" is the learner's choice not to say. */
export const AGE_BANDS = [
  "under_consent_age",
  "minor_over_consent_age",
  "adult",
  "unknown",
] as const;
export type AgeBand = (typeof AGE_BANDS)[number];

/** The 27 member states of the Union (ISO 3166-1 alpha-2, lower case). */
export const RESIDENCE_COUNTRIES = [
  "at",
  "be",
  "bg",
  "cy",
  "cz",
  "de",
  "dk",
  "ee",
  "es",
  "fi",
  "fr",
  "gr",
  "hr",
  "hu",
  "ie",
  "it",
  "lt",
  "lu",
  "lv",
  "mt",
  "nl",
  "pl",
  "pt",
  "ro",
  "se",
  "si",
  "sk",
] as const;
export type ResidenceCountry = (typeof RESIDENCE_COUNTRIES)[number];

export function isResidenceCountry(value: string): value is ResidenceCountry {
  return (RESIDENCE_COUNTRIES as readonly string[]).includes(value);
}

export type ConsentAgeRow = { countryCode: string; age: number | null };

export function consentAgeFor(
  country: string,
  table: readonly ConsentAgeRow[],
): { age: number; sourced: boolean } {
  const age = table.find((row) => row.countryCode === country)?.age ?? null;
  return age === null
    ? { age: DEFAULT_CONSENT_AGE, sourced: false }
    : { age, sourced: true };
}

export function needsParentalConsent(band: AgeBand): boolean {
  return band === "under_consent_age";
}
