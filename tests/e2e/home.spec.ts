import { expect, test } from "@playwright/test";
import { LOCALES, MESSAGES } from "./messages";

for (const locale of LOCALES) {
  test(`home page in ${locale}`, async ({ page }) => {
    const m = MESSAGES[locale];
    await page.goto(`/${locale}`);

    await expect(page.locator("html")).toHaveAttribute("lang", locale);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      m.home.title,
    );
    await expect(page.getByTestId("demo-banner")).toHaveText(m.banner.demo);
    await expect(page.getByText(m.footer.disclaimer)).toBeVisible();
    await expect(
      page
        .getByRole("region", { name: m.home.chooseCountry })
        .getByRole("link"),
    ).toHaveCount(5);

    // N11: one stable URL per language, with hreflang alternates.
    const alternates = page.locator('link[rel="alternate"][hreflang]');
    await expect(alternates).toHaveCount(LOCALES.length + 1);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      new RegExp(`/${locale}$`),
    );
  });
}

test("the root redirects to the visitor's language", async ({ request }) => {
  const response = await request.get("/", {
    headers: { "accept-language": "de-DE,de;q=0.9" },
    maxRedirects: 0,
  });
  expect([307, 308]).toContain(response.status());
  expect(response.headers()["location"]).toMatch(/\/de$/);
});

test("a country page shows its name and the disclaimer", async ({ page }) => {
  await page.goto("/fr/de");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Allemagne");
  await expect(page.getByText("Deutschland")).toBeVisible();
  await expect(
    page.getByRole("link", { name: MESSAGES.fr.country.start }),
  ).toHaveAttribute("href", "/fr/de/lessons");
  await expect(page.getByText(MESSAGES.fr.footer.disclaimer)).toBeVisible();
});

test("changing language keeps the studied country (F01)", async ({ page }) => {
  await page.goto("/fr/nl");
  await page.locator("summary").click();
  await page.getByRole("link", { name: "Deutsch" }).click();
  await expect(page).toHaveURL(/\/de\/nl$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Niederlande",
  );
});

test("the theme choice is applied and remembered", async ({ page }) => {
  await page.goto("/fr");
  await page.getByRole("button", { name: MESSAGES.fr.theme.dark }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(
    page.getByRole("button", { name: MESSAGES.fr.theme.dark }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("unknown pages answer 404 in the page language", async ({ page }) => {
  const response = await page.goto("/it/xx");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    MESSAGES.it.notFound.title,
  );
});

test("health endpoint reports the database", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  // Since phase 8 the deployed version is reported too (checked by ops/deploy.sh).
  expect(await response.json()).toEqual({
    status: "ok",
    database: "ok",
    version: expect.any(String),
  });
});

test("demonstration environments are not indexed", async ({ request }) => {
  const response = await request.get("/robots.txt");
  expect(await response.text()).toContain("Disallow: /");
});
