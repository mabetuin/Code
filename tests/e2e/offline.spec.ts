import { expect, test } from "@playwright/test";
import { MESSAGES } from "./messages";

/**
 * Phase 5, F08: a module downloaded once keeps working without a network:
 * lessons, practice with its corrections, scenes with their videos. A page
 * outside the module shows the offline page. Production build only (make up).
 */
const t = MESSAGES.fr.offline;

test("download the France module, cut the network, keep learning (F08)", async ({
  page,
  context,
}) => {
  test.setTimeout(180_000);
  await page.goto("/fr/fr/offline");
  // The service worker takes control of the page once installed.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect
    .poll(() =>
      page.evaluate(() => navigator.serviceWorker.controller !== null),
    )
    .toBe(true);

  await expect(page.getByText(t.notDownloaded)).toBeVisible();
  await expect(
    page.getByRole("checkbox", { name: /Inclure les vidéos/ }),
  ).toBeChecked();
  await page.getByRole("button", { name: t.download }).click();
  await expect(page.getByText(/Module téléchargé le/)).toBeVisible({
    timeout: 150_000,
  });
  const record = await page.evaluate(
    () =>
      new Promise<unknown>((resolve) => {
        const open = indexedDB.open("code-route", 1);
        open.onsuccess = () =>
          (open.result
            .transaction("modules")
            .objectStore("modules")
            .get("fr-fr").onsuccess = (e) =>
            resolve((e.target as IDBRequest).result));
      }),
  );
  expect(record).toMatchObject({ id: "fr-fr", withVideos: true });

  await context.setOffline(true);

  // A lesson.
  await page.goto("/fr/fr/lessons/alcohol");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  // Practice: the question is corrected in the browser and recorded.
  await page.goto("/fr/fr/practice/driver");
  await page.locator("fieldset input").first().check();
  await page.getByRole("button", { name: MESSAGES.fr.training.check }).click();
  await expect(page.getByRole("status")).toBeVisible();
  expect(
    await page.evaluate(
      () => window.localStorage.getItem("code-route:progress:v1:fr") ?? "",
    ),
  ).toContain('"source":"practice"');

  // A scene: its video plays from the module, up to the decision.
  await page.goto("/fr/fr/scenes");
  await page
    .getByRole("button", { name: new RegExp(`^Le passage piéton`) })
    .click();
  await expect(
    page
      .getByRole("dialog")
      .getByRole("heading", { name: "Que faites-vous ?" }),
  ).toBeVisible({ timeout: 30_000 });
  await page.keyboard.press("Escape");

  // A page outside the module.
  await page.goto("/fr/es");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    /Pas de connexion/,
  );

  await context.setOffline(false);
  await page.goto("/fr/fr/offline");
  await page.getByRole("button", { name: t.remove }).click();
  await expect(page.getByText(t.notDownloaded)).toBeVisible();
});
