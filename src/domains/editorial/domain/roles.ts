import { PILOT_COUNTRIES } from "@/domains/regles/domain/countries";
import { routing } from "@/i18n/routing";

/**
 * F22: editorial roles. Authors and experts work on one country, or on the
 * common core; translators and reviewers on one language, every country
 * included. The administrator only grants and revokes roles: holding that
 * role gives no right to write or validate.
 */
export const STAFF_ROLES = [
  "admin",
  "author",
  "expert",
  "translator",
  "reviewer",
] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

/** Scope of the common core, shared by every country. */
export const COMMON_SCOPE = "eu";
export const SCOPES = [COMMON_SCOPE, ...PILOT_COUNTRIES] as const;

export type Grant = {
  role: StaffRole;
  country: string | null;
  locale: string | null;
};

export type GrantError =
  | "country_required"
  | "unknown_country"
  | "country_not_allowed"
  | "locale_required"
  | "unknown_locale"
  | "locale_not_allowed";

const BY_COUNTRY: readonly StaffRole[] = ["author", "expert"];
const BY_LOCALE: readonly StaffRole[] = ["translator", "reviewer"];

export function grantError(grant: Grant): GrantError | null {
  const byCountry = BY_COUNTRY.includes(grant.role);
  const byLocale = BY_LOCALE.includes(grant.role);
  if (byCountry) {
    if (grant.country === null) return "country_required";
    if (!(SCOPES as readonly string[]).includes(grant.country))
      return "unknown_country";
  } else if (grant.country !== null) return "country_not_allowed";
  if (byLocale) {
    if (grant.locale === null) return "locale_required";
    if (!(routing.locales as readonly string[]).includes(grant.locale))
      return "unknown_locale";
  } else if (grant.locale !== null) return "locale_not_allowed";
  return null;
}

/** Content and rules of a country, or of the common core when null. */
export function scopeOfCountry(countryCode: string | null): string {
  return countryCode ?? COMMON_SCOPE;
}

export function can(
  grants: readonly Grant[],
  role: StaffRole,
  where: { country?: string; locale?: string },
): boolean {
  return grants.some(
    (g) =>
      g.role === role &&
      (where.country === undefined || g.country === where.country) &&
      (where.locale === undefined || g.locale === where.locale),
  );
}

/** Roles shown in the back-office, in French (CLAUDE.md). */
export const ROLE_LABELS: Record<StaffRole, string> = {
  admin: "Administration des rôles",
  author: "Rédaction",
  expert: "Expertise nationale",
  translator: "Traduction",
  reviewer: "Relecture de la traduction",
};
