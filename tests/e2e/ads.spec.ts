import AxeBuilder from "@axe-core/playwright";
import {
  expect,
  test,
  type Browser,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import { MESSAGES } from "./messages";
import { administrator, person, uniqueEmail, type Person } from "./staff";

/**
 * Phase 7 exit condition: the forbidding tests pass without any real
 * identifier (F37 to F41, N14). The consent platform and the AdSense script
 * are fakes served by Playwright: nothing leaves for Google. The publisher id
 * ca-pub-0000000000000000 does not exist.
 *
 * Runs in its own project, after every other test (playwright.config.ts):
 * it switches advertising on for the whole site, then off again.
 */
test.describe.configure({ mode: "serial" });

const CMP = "https://cmp.example.test/cmp.js";
const CLIENT = "ca-pub-0000000000000000";
const de = MESSAGES.de.ads;
const AD_HOSTS =
  /googlesyndication|doubleclick|googleadservices|google\.com\/adsense|cmp\.example\.test/;

/** A fake TCF v2.2 platform: the choice is set by the test. */
const FAKE_CMP = `(() => {
  const choice = window.__e2eConsent;
  const data = (c) => ({
    eventStatus: "useractioncomplete",
    purpose: { consents: { "1": c === "granted" } },
    vendor: { consents: { "755": c === "granted" } },
  });
  window.__tcfapi = (command, version, callback) => {
    if (command === "addEventListener")
      callback(choice ? data(choice) : { eventStatus: "cmpuishown" }, true);
    if (command === "displayConsentUi") window.__e2eChoicesOpened = true;
  };
})();`;

/** A fake adsbygoogle.js: records the queue and fills each slot with a box. */
const FAKE_ADSENSE = `(() => {
  const queue = window.adsbygoogle || [];
  window.__e2eAds = { npa: queue.requestNonPersonalizedAds, pushes: queue.length };
  for (const ins of document.querySelectorAll("ins.adsbygoogle")) {
    ins.innerHTML = '<div style="width:300px;height:250px;background:#8885"></div>';
  }
})();`;

type Visitor = Person & { requests: string[] };

async function visitor(
  browser: Browser,
  consent: "none" | "granted" | "denied",
  options: { email?: string; band?: string; blockAds?: boolean } = {},
): Promise<Visitor> {
  const base = options.email
    ? await person(browser, options.email, options.band)
    : await person(browser, null);
  const requests: string[] = [];
  await watch(base.context, requests, consent, options.blockAds ?? false);
  return { ...base, requests };
}

async function watch(
  context: BrowserContext,
  requests: string[],
  consent: "none" | "granted" | "denied",
  blockAds: boolean,
) {
  await context.addInitScript((c) => {
    (window as unknown as { __e2eConsent?: string }).__e2eConsent =
      c === "none" ? undefined : c;
  }, consent);
  await context.route("**/*", async (route) => {
    const url = route.request().url();
    const local = url.startsWith(
      process.env.E2E_BASE_URL ?? "http://localhost:8080",
    );
    if (!local) requests.push(url);
    if (url.startsWith(CMP)) {
      return route.fulfill({ contentType: "text/javascript", body: FAKE_CMP });
    }
    if (url.includes("googlesyndication.com")) {
      if (blockAds) return route.abort("blockedbyclient");
      return route.fulfill({
        contentType: "text/javascript",
        body: FAKE_ADSENSE,
      });
    }
    // Nothing else may leave the site.
    if (!local) return route.abort("blockedbyclient");
    return route.continue();
  });
}

const adRequests = (v: Visitor) => v.requests.filter((u) => AD_HOSTS.test(u));
const scriptRequests = (v: Visitor) =>
  v.requests.filter((u) => u.includes("googlesyndication.com"));

async function settle(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);
}

let admin: Person;

async function setAds(on: boolean) {
  const { page } = admin;
  await page.goto("/admin/ads");
  const heading = page.getByRole("heading", {
    level: 2,
    name: /^Publicité (active|coupée)$/,
  });
  const isOn = (await heading.textContent()) === "Publicité active";
  if (isOn !== on) {
    await page
      .getByRole("button", {
        name: on ? "Activer la publicité" : "Couper toute la publicité",
      })
      .click();
    await expect(heading).toHaveText(
      on ? "Publicité active" : "Publicité coupée",
    );
  }
}

test.beforeAll(async ({ browser }) => {
  admin = await administrator(browser);
  const { page } = admin;
  await page.goto("/admin/ads");
  await page
    .getByRole("combobox", { name: /^Fournisseur/ })
    .selectOption("adsense");
  await page.getByLabel("Identifiant d'éditeur AdSense").fill(CLIENT);
  await page
    .getByRole("combobox", { name: /^Plateforme de consentement/ })
    .selectOption("tcf");
  await page.getByLabel("Adresse du script de la plateforme (https)").fill(CMP);
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.getByRole("main").getByRole("status")).toHaveText(
    "Réglages de la publicité enregistrés.",
  );
  for (const [pageType, adUnit] of [
    ["home", "1111111111"],
    ["travel", "2222222222"],
    ["signs", "3333333333"],
  ] as const) {
    await page.getByRole("combobox", { name: /^Page/ }).selectOption(pageType);
    await page
      .getByRole("combobox", { name: /^Emplacement/ })
      .selectOption("1");
    await page.getByLabel("Bloc d'annonces AdSense").fill(adUnit);
    const answered = page.waitForResponse(
      (r) => r.request().method() === "POST",
    );
    await page
      .getByRole("button", { name: "Enregistrer l'emplacement" })
      .click();
    await answered;
    await expect(page.getByRole("main").getByRole("status")).toHaveText(
      "Emplacement enregistré.",
    );
  }
  await setAds(true);
});

test.afterAll(async () => {
  // Back to the default state of the development site: no advertising.
  await setAds(false);
  await admin.context.close();
});

test("no ad request before the visitor's choice, nor after a refusal (F39, N14)", async ({
  browser,
}) => {
  const undecided = await visitor(browser, "none");
  await undecided.page.goto("/de/fr/travel");
  await settle(undecided.page);
  expect(scriptRequests(undecided)).toEqual([]);
  expect(adRequests(undecided)).toEqual([CMP]);
  await expect(
    undecided.page.getByRole("complementary", { name: de.label }),
  ).toHaveCount(0);

  const refused = await visitor(browser, "denied");
  await refused.page.goto("/de/fr/travel");
  await settle(refused.page);
  expect(scriptRequests(refused)).toEqual([]);
  await expect(
    refused.page.getByRole("complementary", { name: de.label }),
  ).toHaveCount(0);
  // The choice stays open to change (F39).
  await refused.page.getByRole("button", { name: de.choices }).click();
  expect(
    await refused.page.evaluate(
      () =>
        (window as unknown as { __e2eChoicesOpened?: boolean })
          .__e2eChoicesOpened,
    ),
  ).toBe(true);
  for (const v of [undecided, refused]) await v.context.close();
});

test("after consent: a non-personalised ad, labelled, with the restrictive age signal (F38, F40, F41)", async ({
  browser,
}) => {
  const v = await visitor(browser, "granted");
  await v.page.goto("/de/fr/travel");
  await settle(v.page);
  expect(scriptRequests(v)).toEqual([
    `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${CLIENT}`,
  ]);
  const ad = v.page.getByRole("complementary", { name: de.label });
  await expect(ad).toBeVisible();
  await expect(ad.getByText(de.label, { exact: true })).toBeVisible();
  const ins = ad.locator("ins.adsbygoogle");
  await expect(ins).toHaveAttribute("data-ad-client", CLIENT);
  await expect(ins).toHaveAttribute("data-ad-slot", "2222222222");
  await expect(ins).toHaveAttribute("data-tag-for-age-treatment", "1");
  expect(
    await v.page.evaluate(
      () => (window as unknown as { __e2eAds?: unknown }).__e2eAds,
    ),
  ).toEqual({
    npa: 1,
    pushes: 1,
  });
  await expect(ad.getByRole("link", { name: de.report })).toBeVisible();

  // The home page has one slot, at the bottom.
  await v.page.goto("/de");
  await settle(v.page);
  await expect(
    v.page.getByRole("complementary", { name: de.label }),
  ).toHaveCount(1);
  await expect(v.page.locator("ins.adsbygoogle")).toHaveAttribute(
    "data-ad-slot",
    "1111111111",
  );
  await v.context.close();
});

test("never an ad request from a page where advertising is forbidden (rule 6)", async ({
  browser,
}) => {
  const v = await visitor(browser, "granted");
  const forbidden = [
    "/de/fr",
    "/de/fr/lessons",
    "/de/fr/lessons/alcohol",
    "/de/lessons/blind-spots",
    "/de/fr/exam",
    "/de/fr/practice",
    "/de/fr/practice/traffic",
    "/de/fr/placement",
    "/de/fr/review",
    "/de/fr/scenes",
    "/de/fr/progress",
    "/de/fr/offline",
    "/de/compare/fr/de",
    "/de/account",
    "/de/parental-consent",
    "/de/report",
  ];
  for (const path of forbidden) {
    await v.page.goto(path);
    await settle(v.page);
    expect(adRequests(v), path).toEqual([]);
    await expect(v.page.locator("ins.adsbygoogle"), path).toHaveCount(0);
  }
  await v.context.close();
});

test("a declared minor never gets an ad; an adult gets the adult signal (F40)", async ({
  browser,
}) => {
  const minorBand = MESSAGES.fr.account.bandMinor.replace("{age}", "15");
  const minor = await visitor(browser, "granted", {
    email: uniqueEmail("minor"),
    band: minorBand,
  });
  for (const path of ["/de", "/de/fr/travel", "/de/signs"]) {
    await minor.page.goto(path);
    await settle(minor.page);
    expect(adRequests(minor), path).toEqual([]);
  }

  const adult = await visitor(browser, "granted", {
    email: uniqueEmail("adult"),
  });
  await adult.page.goto("/de/signs");
  await settle(adult.page);
  await expect(adult.page.locator("ins.adsbygoogle")).toHaveAttribute(
    "data-tag-for-age-treatment",
    "0",
  );
  for (const p of [minor, adult]) {
    await p.page.request.delete("/api/v1/account", {
      headers: { Origin: new URL(p.page.url()).origin },
      data: { confirm: true },
    });
    await p.context.close();
  }
});

test("the global switch cuts every ad at once, without deployment (F37)", async ({
  browser,
}) => {
  await setAds(false);
  const v = await visitor(browser, "granted");
  for (const path of ["/de", "/de/fr/travel", "/de/signs"]) {
    await v.page.goto(path);
    await settle(v.page);
  }
  expect(adRequests(v)).toEqual([]);
  await setAds(true);
  await v.page.goto("/de/fr/travel");
  await settle(v.page);
  expect(scriptRequests(v)).toHaveLength(1);
  await v.context.close();
});

test("ads do not shift the content (CLS ≤ 0.1) and the site works with a blocker (N14)", async ({
  browser,
}) => {
  for (const blockAds of [false, true]) {
    for (const width of [360, 1440]) {
      const v = await visitor(browser, "granted", { blockAds });
      await v.page.setViewportSize({ width, height: 800 });
      await v.page.addInitScript(() => {
        const w = window as unknown as { __cls: number };
        w.__cls = 0;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries() as (PerformanceEntry & {
            value: number;
            hadRecentInput: boolean;
          })[]) {
            if (!entry.hadRecentInput) w.__cls += entry.value;
          }
        }).observe({ type: "layout-shift", buffered: true });
      });
      await v.page.goto("/de/fr/travel");
      await settle(v.page);
      await v.page.mouse.wheel(0, 4000);
      await v.page.waitForTimeout(500);
      const cls = await v.page.evaluate(
        () => (window as unknown as { __cls: number }).__cls,
      );
      expect(cls, `CLS at ${width}px, blocker ${blockAds}`).toBeLessThanOrEqual(
        0.1,
      );
      await expect(v.page.getByRole("heading", { level: 1 })).toBeVisible();
      await v.context.close();
    }
  }
});

test("a visitor reports an ad; the administrator sees it (F41)", async ({
  browser,
}) => {
  const v = await visitor(browser, "granted");
  await v.page.goto("/de/fr/travel");
  await settle(v.page);
  await v.page.getByRole("link", { name: de.report }).click();
  await expect(v.page.getByRole("heading", { level: 1 })).toHaveText(de.title);
  await v.page
    .getByRole("radio", { name: de.reasons.blocked_category })
    .check();
  await v.page.getByLabel(de.message).fill("Werbung für Radarwarner.");
  await v.page.getByRole("button", { name: de.send }).click();
  await expect(v.page.getByRole("status")).toHaveText(de.sent);
  await v.context.close();

  await admin.page.goto("/admin/ads");
  await expect(
    admin.page.locator("section[aria-labelledby=signalements] li").first(),
  ).toContainText("Werbung für Radarwarner.");
});

const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 1440, height: 900 },
];

test("advertising screens: 360 and 1440 px, both themes, axe-core", async ({
  browser,
}) => {
  test.setTimeout(180_000);
  const v = await visitor(browser, "granted");
  const screens: { slug: string; page: Page; path: string }[] = [
    { slug: "ads-travel-de", page: v.page, path: "/de/fr/travel" },
    { slug: "ads-home-de", page: v.page, path: "/de" },
    {
      slug: "ad-report-de",
      page: v.page,
      path: "/de/ad-report?page=%2Fde%2Ffr%2Ftravel&slot=1",
    },
    { slug: "admin-ads", page: admin.page, path: "/admin/ads" },
  ];
  for (const { slug, page, path } of screens) {
    for (const viewport of VIEWPORTS) {
      for (const colorScheme of ["light", "dark"] as const) {
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme });
        await page.goto(path);
        await settle(page);
        const axe = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .exclude("ins.adsbygoogle")
          .analyze();
        expect(
          axe.violations,
          `${slug}: ${JSON.stringify(axe.violations, null, 2)}`,
        ).toEqual([]);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(overflow, `${slug}: horizontal overflow`).toBeLessThanOrEqual(0);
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
            .filter((b) => b.w > 1 && b.h > 1)
            .filter((b) => b.w < 44 || b.h < 44),
        );
        expect(tooSmall, `${slug}: targets smaller than 44 × 44 px`).toEqual(
          [],
        );
        await page.screenshot({
          path: `test-results/screens/${slug}-${viewport.width}-${colorScheme}.png`,
          fullPage: true,
        });
      }
    }
  }
  await v.context.close();
});
