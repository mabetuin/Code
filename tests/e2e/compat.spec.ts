import { expect, test } from "@playwright/test";

/**
 * N10: the main journeys in the three engines Playwright ships (Chromium,
 * Firefox, WebKit), on a 320 px screen. Projects "chromium", "firefox" and
 * "webkit". These are the engines of Playwright 1.66, not the last two
 * versions of each browser on every system.
 */
test.use({ viewport: { width: 320, height: 640 } });

async function noHorizontalScroll(page: import("@playwright/test").Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow, "horizontal overflow at 320 px").toBeLessThanOrEqual(0);
}

test("home, country, lesson and travel sheet read well at 320 px", async ({
  page,
}) => {
  for (const path of [
    "/fr",
    "/fr/fr",
    "/fr/fr/lessons/speed-limits",
    "/fr/lessons/blind-spots",
    "/fr/fr/travel",
    "/fr/compare/fr/it",
    "/fr/signs",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    // Every module page says the site is not an official exam service.
    await expect(page.locator("footer")).toContainText(/officiel/i);
    await noHorizontalScroll(page);
  }
});

test("practice: an answer is corrected and explained", async ({ page }) => {
  await page.goto("/fr/fr/practice/traffic");
  await page.locator("fieldset input").first().check();
  await page.getByRole("button", { name: "Valider" }).click();
  await expect(page.getByRole("status")).toBeVisible();
  await noHorizontalScroll(page);
});

test("mock exam: the French exam starts on question 1 of 40", async ({
  page,
}) => {
  await page.goto("/fr/fr/exam");
  await page.getByRole("button", { name: "Commencer l'examen" }).click();
  await expect(page.getByText("Question 1 sur 40")).toBeVisible();
  await noHorizontalScroll(page);
});

test("signs: searching by word finds the sign", async ({ page }) => {
  await page.goto("/fr/signs");
  await page.getByRole("searchbox").fill("stop");
  await page.getByRole("searchbox").press("Enter");
  await expect(page).toHaveURL(/q=stop/);
  await expect(page.getByRole("heading", { level: 2 })).toHaveText([
    "Arrêt obligatoire (stop)",
  ]);
  await noHorizontalScroll(page);
});

test("scenes: the text version of a scene can be played", async ({ page }) => {
  await page.goto("/fr/fr/scenes");
  await page.getByLabel("Version texte au lieu de la vidéo").check();
  await page.getByRole("button", { name: "Commencer les 6 scènes" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Scène 1 sur 6")).toBeVisible();
  await dialog.locator("ul button").first().click();
  await expect(dialog.getByRole("status")).toContainText(
    /Bonne décision|Mauvaise décision/,
  );
  await noHorizontalScroll(page);
});

test("account: the sign-in form is usable", async ({ page }) => {
  await page.goto("/fr/account");
  await expect(page.getByLabel(/adresse/i).first()).toBeVisible();
  await noHorizontalScroll(page);
});
