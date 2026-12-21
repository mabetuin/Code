export const SIGN_SHAPES = [
  "octagon",
  "triangle_down",
  "triangle_up",
  "circle",
  "square",
  "diamond",
] as const;
export type SignShape = (typeof SIGN_SHAPES)[number];

export const SIGN_COLOURS = [
  "red",
  "white",
  "blue",
  "yellow",
  "black",
] as const;
export type SignColour = (typeof SIGN_COLOURS)[number];

export type SearchableSign = {
  slug: string;
  shape: string;
  colours: readonly string[];
  countries: readonly { code: string; officialCode: string }[];
  texts: { name: string; meaning: string; keywords: readonly string[] };
};

export type SignFilters = {
  shape?: string;
  colour?: string;
  country?: string;
  query?: string;
};

/** Lowercase, no accents, punctuation turned into spaces. */
export function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function haystack(sign: SearchableSign): string {
  return normalize(
    [
      sign.texts.name,
      sign.texts.meaning,
      ...sign.texts.keywords,
      ...sign.countries.map((c) => c.officialCode),
    ].join(" "),
  );
}

/** F09: search by shape, colour, word (in the display language) and country. */
export function searchSigns<S extends SearchableSign>(
  signs: readonly S[],
  filters: SignFilters,
): S[] {
  const words = filters.query
    ? normalize(filters.query).split(" ").filter(Boolean)
    : [];
  return signs.filter((sign) => {
    if (filters.shape && sign.shape !== filters.shape) return false;
    if (filters.colour && !sign.colours.includes(filters.colour)) return false;
    if (
      filters.country &&
      !sign.countries.some((c) => c.code === filters.country)
    ) {
      return false;
    }
    if (words.length > 0) {
      const text = haystack(sign);
      if (!words.every((w) => text.includes(w))) return false;
    }
    return true;
  });
}
