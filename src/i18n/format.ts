/** "22 décembre 2026" in French. `iso` is a calendar date (YYYY-MM-DD). */
export function formatDate(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));
}

/** Name of a language in the display language: "anglais" for en in fr. */
export function languageName(code: string, displayLocale: string): string {
  return (
    new Intl.DisplayNames([displayLocale], { type: "language" }).of(code) ??
    code
  );
}

/** Text in the display language, then English, then any, with its language. */
export function pickLocalized(
  labels: Record<string, string> | null,
  locale: string,
): { text: string; lang: string } | null {
  if (!labels) return null;
  for (const lang of [locale, "en", ...Object.keys(labels)]) {
    const text = labels[lang];
    if (text) return { text, lang };
  }
  return null;
}

/** Picks the label in the display language, then English, then any. */
export function pickLabel(
  labels: Record<string, string> | null,
  locale: string,
): string | null {
  return pickLocalized(labels, locale)?.text ?? null;
}
