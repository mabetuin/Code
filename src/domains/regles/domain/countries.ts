/**
 * Countries covered by V1. Adding a country is an editorial task: national
 * rules live in the database, not here. This list only drives routing.
 */
export const PILOT_COUNTRIES = ["fr", "de", "es", "it", "nl"] as const;

export type CountryCode = (typeof PILOT_COUNTRIES)[number];

/** Official language(s) at national level, first one used for the endonym. */
export const OFFICIAL_LOCALES: Readonly<
  Record<CountryCode, readonly [string, ...string[]]>
> = {
  fr: ["fr"],
  de: ["de"],
  es: ["es"],
  it: ["it"],
  nl: ["nl"],
};

export function isCountryCode(value: string): value is CountryCode {
  return (PILOT_COUNTRIES as readonly string[]).includes(value);
}

function regionName(code: CountryCode, displayLocale: string): string {
  // With the default `fallback: "code"`, `of()` always returns a string for a
  // well-formed region code; the `undefined` in its type cannot happen here.
  const names = new Intl.DisplayNames([displayLocale], {
    type: "region",
    fallback: "code",
  });
  return names.of(code.toUpperCase()) as string;
}

/** Country name in the display language, e.g. "Allemagne" for de in fr. */
export function countryName(code: CountryCode, displayLocale: string): string {
  return regionName(code, displayLocale);
}

/** Country name in its own first official language, e.g. "Deutschland". */
export function countryEndonym(code: CountryCode): {
  name: string;
  lang: string;
} {
  const lang = OFFICIAL_LOCALES[code][0];
  return { name: regionName(code, lang), lang };
}
