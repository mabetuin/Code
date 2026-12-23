import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/**
 * Every finished screen, at 360 px and 1440 px, in both themes:
 * no axe-core violation, no horizontal scroll, targets of at least 44 × 44 px.
 * German texts are included because they are usually the longest.
 * Screenshots are kept in test-results/screens for visual review.
 */
const PAGES = [
  { slug: "home-de", path: "/de" },
  { slug: "home-fr", path: "/fr" },
  { slug: "country-de-nl", path: "/de/nl" },
  { slug: "lessons-de-de", path: "/de/de/lessons" },
  { slug: "lesson-de-speed", path: "/de/de/lessons/speed-limits" },
  { slug: "lesson-de-common", path: "/de/lessons/blind-spots" },
  { slug: "travel-de-fr", path: "/de/fr/travel" },
  { slug: "compare-de-fr-it", path: "/de/compare/fr/it" },
  { slug: "signs-de", path: "/de/signs" },
  { slug: "practice-de-de", path: "/de/de/practice" },
  { slug: "practice-de-traffic", path: "/de/de/practice/traffic" },
  { slug: "exam-de-de", path: "/de/de/exam" },
  { slug: "placement-de-de", path: "/de/de/placement" },
  { slug: "review-de-de", path: "/de/de/review" },
  { slug: "scenes-de-de", path: "/de/de/scenes" },
  { slug: "progress-de-de", path: "/de/de/progress" },
  { slug: "account-de", path: "/de/account" },
  { slug: "account-passkey-de", path: "/de/account/passkey" },
  { slug: "offline-de-fr", path: "/de/fr/offline" },
  { slug: "notfound-de", path: "/de/xx" },
  // Added for the acceptance (phase 9): every V1 route is checked.
  { slug: "country-fr-fr", path: "/fr/fr" },
  { slug: "lessons-de-common", path: "/de/lessons" },
  { slug: "compare-de", path: "/de/compare" },
  { slug: "signs-de-octagon", path: "/de/signs?shape=octagon" },
  { slug: "account-link-de", path: "/de/account/link" },
  { slug: "parental-consent-de", path: "/de/parental-consent" },
];
const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 1440, height: 900 },
];
const SCHEMES = ["light", "dark"] as const;

for (const { slug, path } of PAGES) {
  for (const viewport of VIEWPORTS) {
    for (const colorScheme of SCHEMES) {
      test(`${slug} ${viewport.width}px ${colorScheme}`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme });
        await page.goto(path);

        const axe = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        expect(axe.violations, JSON.stringify(axe.violations, null, 2)).toEqual(
          [],
        );

        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(overflow, "horizontal overflow (px)").toBeLessThanOrEqual(0);

        const tooSmall = await page.evaluate(() =>
          [...document.querySelectorAll("a, button, summary")]
            .map((el) => {
              const box = el.getBoundingClientRect();
              return {
                text: el.textContent?.trim(),
                w: box.width,
                h: box.height,
              };
            })
            // Hidden elements and the visually hidden skip link are not targets.
            .filter((b) => b.w > 1 && b.h > 1)
            .filter((b) => b.w < 44 || b.h < 44),
        );
        expect(tooSmall, "targets smaller than 44 × 44 px").toEqual([]);

        await page.screenshot({
          path: `test-results/screens/${slug}-${viewport.width}-${colorScheme}.png`,
          fullPage: true,
        });
      });
    }
  }
}

/** N10: from a 320 px screen, nothing scrolls sideways and axe-core stays clean. */
for (const { slug, path } of PAGES) {
  test(`${slug} 320px`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(path);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow, "horizontal overflow at 320 px").toBeLessThanOrEqual(0);
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(axe.violations, JSON.stringify(axe.violations, null, 2)).toEqual([]);
  });
}
