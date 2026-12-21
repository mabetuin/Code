/** Name of a language in itself, capitalised: "Deutsch", "Français". */
export function languageEndonym(locale: string): string {
  const names = new Intl.DisplayNames([locale], { type: "language" });
  const name = names.of(locale) ?? locale;
  return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
}
