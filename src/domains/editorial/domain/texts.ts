/**
 * The translatable texts of a content body, addressed by a dotted path
 * ("sections.0.paragraphs.1"). The back-office edits them one by one and
 * XLIFF carries one unit per path, so a translation always keeps the
 * structure, numbers, images and answers of its source.
 */
export type TextUnit = { path: string; text: string };

export class TextsError extends Error {
  override name = "TextsError";
}

/** Keys whose string values are addresses or identifiers, not text. */
const NOT_TEXT = new Set(["src", "url", "type", "ruleKeys"]);

export function textUnits(body: unknown): TextUnit[] {
  const units: TextUnit[] = [];
  const walk = (value: unknown, path: string[]) => {
    if (typeof value === "string") {
      units.push({ path: path.join("."), text: value });
      return;
    }
    if (Array.isArray(value)) {
      value.forEach((v, i) => walk(v, [...path, String(i)]));
      return;
    }
    if (value && typeof value === "object") {
      for (const [key, v] of Object.entries(value)) {
        if (!NOT_TEXT.has(key)) walk(v, [...path, key]);
      }
    }
  };
  walk(body, []);
  return units;
}

/** A copy of `body` with the given texts replaced; unknown paths are refused. */
export function withTexts(
  body: unknown,
  texts: Readonly<Record<string, string>>,
): unknown {
  const known = new Set(textUnits(body).map((u) => u.path));
  for (const path of Object.keys(texts)) {
    if (!known.has(path)) {
      throw new TextsError(`« ${path} » n'est pas un texte de ce contenu.`);
    }
  }
  const copy = (value: unknown, path: string[]): unknown => {
    if (typeof value === "string") return texts[path.join(".")] ?? value;
    if (Array.isArray(value))
      return value.map((v, i) => copy(v, [...path, String(i)]));
    if (value && typeof value === "object") {
      return Object.fromEntries(
        Object.entries(value).map(([key, v]) => [
          key,
          NOT_TEXT.has(key) ? v : copy(v, [...path, key]),
        ]),
      );
    }
    return value;
  };
  return copy(body, []);
}
