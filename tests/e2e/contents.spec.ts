import { expect, test } from "@playwright/test";
import { MESSAGES } from "./messages";

/** Phase 2 screens, on the demonstration content loaded by `make seed`. */

test("a national lesson shows the rule values in force, with their sources (F03, F20)", async ({
  page,
}) => {
  await page.goto("/fr/fr/lessons/speed-limits");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Les limitations de vitesse en France",
  );
  // Values come from the rules, never from the lesson text.
  await expect(
    page.locator('[data-rule="speed.motorway.default"]').first(),
  ).toHaveText("130\u00a0km/h");
  await expect(
    page.locator('[data-rule="speed.motorway.wet"]').first(),
  ).toHaveText("110\u00a0km/h");
  await expect(
    page.getByRole("heading", { name: MESSAGES.fr.lesson.rulesUsed }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /fiche F19460/ }).first(),
  ).toHaveAttribute(
    "href",
    "https://www.service-public.gouv.fr/particuliers/vosdroits/F19460",
  );
});

test("a lesson missing in the display language falls back to English and says so", async ({
  page,
}) => {
  await page.goto("/it/de/lessons/alcohol");
  await expect(
    page.getByText(
      "Questa pagina non è ancora tradotta nella tua lingua. È mostrata in inglese.",
    ),
  ).toBeVisible();
  await expect(page.locator("article")).toHaveAttribute("lang", "en");
  await expect(
    page.locator('[data-rule="alcohol.blood.novice"]').first(),
  ).toHaveText(MESSAGES.it.rules.prohibited);
});

test("the common core lists its three lessons and cites no national rule", async ({
  page,
}) => {
  await page.goto("/fr/de/lessons");
  await expect(
    page
      .getByRole("region", { name: MESSAGES.fr.lessons.common })
      .getByRole("link"),
  ).toHaveCount(3);
  await page.getByRole("link", { name: /Le temps de réaction/ }).click();
  await expect(page).toHaveURL(/\/fr\/lessons\/reaction-distance\?from=de$/);
  await expect(page.locator("[data-rule]")).toHaveCount(0);
  await expect(page.getByRole("img")).toHaveAttribute(
    "alt",
    /50, 90 et 130 km\/h/,
  );
});

test("the travel sheet is readable without an account, with official sources", async ({
  page,
}) => {
  await page.goto("/en/es/travel");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Driving in Spain",
  );
  await expect(
    page.locator('[data-rule-key="speed.motorway.default"]'),
  ).toContainText("120\u00a0km/h");
  await expect(
    page.locator('[data-rule-key="speed.urban.single_lane"]'),
  ).toContainText("30\u00a0km/h");
  await expect(
    page.locator('[data-rule-key="speed.urban.single_lane"]'),
  ).toContainText("in force since May 11, 2021");
  await expect(
    page.getByRole("link", { name: /Official State Gazette/ }),
  ).toBeVisible();
});

test("comparing two countries shows only the differences (F07)", async ({
  page,
}) => {
  await page.goto("/fr/compare?a=fr&b=de");
  await expect(page).toHaveURL(/\/fr\/compare\/fr\/de$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "France et Allemagne",
  );
  const motorway = page.locator('li[data-status="different"]', {
    hasText: "autoroute (voitures)",
  });
  await expect(motorway).toContainText("130\u00a0km/h");
  await expect(motorway).toContainText(MESSAGES.fr.rules.none);
  // Same urban limit on both sides: hidden and counted.
  await expect(
    page.locator("li", { hasText: "agglomération, règle générale" }),
  ).toHaveCount(0);
  await expect(page.getByText(/règles? identiques? n/)).toBeVisible();
  await expect(page.locator('li[data-status="not_comparable"]')).toContainText(
    "unités différentes",
  );
});

test("comparing a country with itself asks for two countries", async ({
  page,
}) => {
  await page.goto("/fr/compare?a=fr&b=fr");
  await expect(page.locator("main").getByRole("alert")).toHaveText(
    MESSAGES.fr.compare.sameCountry,
  );
});

test("signs can be searched by country, shape and word (F09)", async ({
  page,
}) => {
  await page.goto("/de/signs?country=es");
  await expect(page.getByRole("status")).toHaveText("3 Zeichen");
  await page.goto("/fr/signs?shape=octagon");
  await expect(page.getByRole("heading", { level: 2 })).toHaveText([
    "Arrêt obligatoire (stop)",
  ]);
  await page.goto("/nl/signs?q=rotonde");
  await expect(page.getByRole("heading", { level: 2 })).toHaveText(["Rotonde"]);
  await expect(page.getByText("Italië fig. II.84")).toBeVisible();
  await page.goto("/fr/signs?country=fr");
  // France: no official source opened yet, so no sign is attached to it.
  await expect(page.getByRole("status")).toHaveText(
    "Aucun panneau ne correspond.",
  );
});

test("the sign search form works without JavaScript", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/fr/signs");
  await page.getByLabel(MESSAGES.fr.signs.colour).selectOption("blue");
  await page.getByRole("button", { name: MESSAGES.fr.signs.submit }).click();
  await expect(page).toHaveURL(/colour=blue/);
  await expect(page.getByRole("status")).toHaveText("1 panneau");
  await context.close();
});

test("lessons and travel sheets describe themselves in JSON-LD (D07)", async ({
  page,
}) => {
  const read = async (path: string) => {
    await page.goto(path);
    const text = await page
      .locator('script[type="application/ld+json"]')
      .textContent();
    return JSON.parse(text ?? "{}") as Record<string, unknown>;
  };
  expect(await read("/de/fr/lessons/speed-limits")).toMatchObject({
    "@type": "LearningResource",
    inLanguage: expect.any(String),
    about: { "@type": "Country", name: "Frankreich" },
  });
  expect(await read("/fr/lessons/blind-spots")).toMatchObject({
    "@type": "LearningResource",
  });
  expect(await read("/fr/it/travel")).toMatchObject({
    "@type": "WebPage",
    about: { name: "Italie" },
    citation: { url: expect.stringMatching(/^https:\/\//) },
  });
});
