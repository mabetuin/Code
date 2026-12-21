import { describe, expect, it } from "vitest";
import { normalize, searchSigns, type SearchableSign } from "./sign-search";

const signs: SearchableSign[] = [
  {
    slug: "stop",
    shape: "octagon",
    colours: ["red", "white"],
    countries: [
      { code: "de", officialCode: "Zeichen 206" },
      { code: "es", officialCode: "R-2" },
    ],
    texts: {
      name: "Arrêt obligatoire",
      meaning: "Marquez l'arrêt",
      keywords: ["stop"],
    },
  },
  {
    slug: "no-entry",
    shape: "circle",
    colours: ["red", "white"],
    countries: [{ code: "it", officialCode: "fig. II.47" }],
    texts: {
      name: "Sens interdit",
      meaning: "Entrée interdite",
      keywords: ["interdiction"],
    },
  },
  {
    slug: "roundabout",
    shape: "circle",
    colours: ["blue", "white"],
    countries: [{ code: "nl", officialCode: "D1" }],
    texts: {
      name: "Carrefour giratoire",
      meaning: "Sens obligatoire",
      keywords: ["rond-point"],
    },
  },
];

const slugs = (list: SearchableSign[]) => list.map((s) => s.slug);

describe("searchSigns (F09)", () => {
  it("returns every sign without filter", () => {
    expect(slugs(searchSigns(signs, {}))).toEqual([
      "stop",
      "no-entry",
      "roundabout",
    ]);
  });

  it("filters by shape, colour and country", () => {
    expect(slugs(searchSigns(signs, { shape: "circle" }))).toEqual([
      "no-entry",
      "roundabout",
    ]);
    expect(slugs(searchSigns(signs, { colour: "blue" }))).toEqual([
      "roundabout",
    ]);
    expect(slugs(searchSigns(signs, { country: "es" }))).toEqual(["stop"]);
  });

  it("searches words without accents or case, including official codes", () => {
    expect(slugs(searchSigns(signs, { query: "ARRET" }))).toEqual(["stop"]);
    expect(slugs(searchSigns(signs, { query: "rond point" }))).toEqual([
      "roundabout",
    ]);
    expect(slugs(searchSigns(signs, { query: "II.47" }))).toEqual(["no-entry"]);
  });

  it("combines filters", () => {
    expect(
      slugs(searchSigns(signs, { shape: "circle", query: "interdit" })),
    ).toEqual(["no-entry"]);
    expect(searchSigns(signs, { colour: "blue", country: "it" })).toEqual([]);
  });
});

describe("normalize", () => {
  it("removes accents, case and punctuation differences", () => {
    expect(normalize("Rond-Point É")).toBe("rond point e");
  });
});
