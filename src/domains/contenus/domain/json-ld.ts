/**
 * Structured data (schema.org, JSON-LD) for lessons and travel sheets (D07,
 * open standards of the specification §7). Built from the page's own content.
 */
type Base = { url: string; title: string; locale: string };

const country = (name: string) => ({ "@type": "Country", name });

export function lessonJsonLd(lesson: Base & { country?: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "LearningResource",
    name: lesson.title,
    url: lesson.url,
    inLanguage: lesson.locale,
    learningResourceType: "lesson",
    isAccessibleForFree: true,
    ...(lesson.country ? { about: country(lesson.country) } : {}),
  };
}

export function travelJsonLd(
  sheet: Base & { country: string; authority: { name: string; url: string } },
) {
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: sheet.title,
    url: sheet.url,
    inLanguage: sheet.locale,
    isAccessibleForFree: true,
    about: country(sheet.country),
    citation: {
      "@type": "WebPage",
      name: sheet.authority.name,
      url: sheet.authority.url,
    },
  };
}

/** JSON safe inside a <script> element: "<" is escaped (Next.js guide on JSON-LD). */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
