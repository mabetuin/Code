import { describe, expect, it } from "vitest";
import { routing } from "./routing";
import de from "./messages/de.json";
import en from "./messages/en.json";
import es from "./messages/es.json";
import fr from "./messages/fr.json";
import it_ from "./messages/it.json";
import nl from "./messages/nl.json";

const catalogues: Record<string, unknown> = { de, en, es, fr, it: it_, nl };

function keys(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null) return [prefix];
  return Object.entries(value).flatMap(([k, v]) =>
    keys(v, prefix ? `${prefix}.${k}` : k),
  );
}

describe("interface messages", () => {
  it("exist for the six V1 locales", () => {
    expect([...routing.locales].sort()).toEqual(Object.keys(catalogues).sort());
  });

  it("share exactly the same keys as French", () => {
    const reference = keys(fr).sort();
    for (const [locale, messages] of Object.entries(catalogues)) {
      expect(keys(messages).sort(), locale).toEqual(reference);
    }
  });

  it("have no empty string", () => {
    for (const [locale, messages] of Object.entries(catalogues)) {
      const flat = JSON.stringify(messages);
      expect(flat.includes('""'), locale).toBe(false);
    }
  });
});
