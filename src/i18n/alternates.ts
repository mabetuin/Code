import { routing, type Locale } from "./routing";

/** Path of a page for a given UI locale. `path` starts with "/". */
export function localizedPath(locale: Locale, path: string): string {
  return path === "/" ? `/${locale}` : `/${locale}${path}`;
}

/** Canonical URL and hreflang alternates (N11) for a locale-independent path. */
export function alternatesFor(locale: Locale, path: string) {
  const languages: Record<string, string> = {};
  for (const other of routing.locales) {
    languages[other] = localizedPath(other, path);
  }
  languages["x-default"] = localizedPath(routing.defaultLocale, path);
  return { canonical: localizedPath(locale, path), languages };
}
