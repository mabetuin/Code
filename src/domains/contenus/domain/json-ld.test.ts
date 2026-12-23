import { describe, expect, it } from "vitest";
import { lessonJsonLd, serializeJsonLd, travelJsonLd } from "./json-ld";

describe("JSON-LD (D07)", () => {
  it("describes a lesson as a free learning resource in its language", () => {
    expect(
      lessonJsonLd({
        url: "https://example.org/de/fr/lessons/speed-limits",
        title: "Tempolimits",
        locale: "de",
        country: "Frankreich",
      }),
    ).toEqual({
      "@context": "https://schema.org",
      "@type": "LearningResource",
      name: "Tempolimits",
      url: "https://example.org/de/fr/lessons/speed-limits",
      inLanguage: "de",
      learningResourceType: "lesson",
      isAccessibleForFree: true,
      about: { "@type": "Country", name: "Frankreich" },
    });
  });

  it("leaves the country out for a common-core lesson", () => {
    expect(
      lessonJsonLd({
        url: "https://e.org/fr/lessons/x",
        title: "X",
        locale: "fr",
      }),
    ).not.toHaveProperty("about");
  });

  it("describes a travel sheet and cites its official authority", () => {
    expect(
      travelJsonLd({
        url: "https://example.org/fr/it/travel",
        title: "Conduire en Italie",
        locale: "fr",
        country: "Italie",
        authority: { name: "Ministero", url: "https://www.mit.gov.it/" },
      }),
    ).toMatchObject({
      "@type": "WebPage",
      about: { "@type": "Country", name: "Italie" },
      citation: {
        "@type": "WebPage",
        name: "Ministero",
        url: "https://www.mit.gov.it/",
      },
    });
  });

  it("cannot close the script element it is written into", () => {
    const text = serializeJsonLd({
      name: "</script><script>alert(1)</script>",
    });
    expect(text).not.toContain("<");
    expect(JSON.parse(text)).toEqual({
      name: "</script><script>alert(1)</script>",
    });
  });
});
