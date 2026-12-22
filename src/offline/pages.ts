import { THEMES } from "@/domains/contenus/domain/themes";

/**
 * F08: a module is one country studied in one interface language. These are
 * the pages it keeps for use without a network. Account and parental consent
 * pages are never kept: they hold personal data and need the server anyway.
 */
export function modulePages(
  locale: string,
  country: string,
  lessons: { national: readonly string[]; common: readonly string[] },
): string[] {
  const base = `/${locale}/${country}`;
  return [
    base,
    `${base}/lessons`,
    ...lessons.national.map((slug) => `${base}/lessons/${slug}`),
    ...lessons.common.map(
      (slug) => `/${locale}/lessons/${slug}?from=${country}`,
    ),
    `${base}/travel`,
    `${base}/practice`,
    ...THEMES.map((theme) => `${base}/practice/${theme}`),
    `${base}/placement`,
    `${base}/exam`,
    `${base}/review`,
    `${base}/scenes`,
    `${base}/progress`,
    `${base}/offline`,
    `/${locale}/signs?country=${country}`,
  ];
}

export const moduleId = (country: string, locale: string) =>
  `${country}-${locale}`;

/** Same-origin files a page needs (scripts, styles, fonts, images), found in its HTML or CSS. */
export function assetsIn(text: string): string[] {
  const found = new Set<string>();
  for (const m of text.matchAll(/\/_next\/static\/[\w\-./~%]+/g))
    found.add(m[0].replace(/\\$/, ""));
  // Chunks named in the inline React payload, without the leading /_next/.
  for (const m of text.matchAll(
    /["'(]static\/(chunks|css|media)\/[\w\-./~%]+/g,
  ))
    found.add(`/_next/${m[0].slice(1)}`);
  for (const m of text.matchAll(
    /(?:src|href|poster)=["'](\/(?:signs|illustrations|scenes)\/[\w\-./]+)["']/g,
  ))
    found.add(m[1] as string);
  return [...found].sort();
}
