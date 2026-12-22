import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { MESSAGES } from "./messages";

/**
 * Phase 4: the eight 3D scenes are playable with the keyboard, by touch and
 * in a text version (F28 to F34). Videos come from public/scenes (make scenes).
 */
const fr = MESSAGES.fr.scenes;
const de = MESSAGES.de.scenes;

const dialog = (page: Page) => page.getByRole("dialog");

/** Index (1-based) of a choice in the decision panel. */
async function choiceNumber(page: Page, text: RegExp): Promise<number> {
  const labels = await dialog(page).locator("ul button").allTextContents();
  const i = labels.findIndex((l) => text.test(l));
  expect(i, `choix ${text}`).toBeGreaterThanOrEqual(0);
  return i + 1;
}

test("keyboard: approach, decision with 1–4, consequence, slow motion, other angle (F29, F30)", async ({
  page,
}) => {
  await page.goto("/fr/fr/scenes");
  await page
    .getByRole("button", { name: new RegExp(`^Le passage piéton`) })
    .click();
  const panel = dialog(page);
  await expect(panel).toBeVisible();
  // The approach video plays, then stops on the decision.
  await expect(panel.locator("video")).toBeVisible();
  await expect(
    panel.getByRole("heading", { name: "Que faites-vous ?" }),
  ).toBeVisible({
    timeout: 20_000,
  });
  await expect(panel.locator("ul button").first()).toBeFocused();
  const n = await choiceNumber(page, /m'arrête avant le passage/);
  await page.keyboard.press(String(n));

  // Consequence clip, then the explanation.
  await expect(panel.getByRole("status")).toContainText(fr.correct, {
    timeout: 20_000,
  });
  await expect(panel.getByText(/doit pouvoir le faire/)).toBeVisible();

  await panel.getByRole("button", { name: fr.slowMotion }).click();
  await expect
    .poll(() =>
      panel.locator("video").evaluate((v: HTMLVideoElement) => v.playbackRate),
    )
    .toBe(0.5);
  await expect(panel.getByRole("button", { name: fr.otherAngle })).toBeVisible({
    timeout: 20_000,
  });
  await panel.getByRole("button", { name: fr.otherAngle }).click();
  await expect(panel.locator("video source").first()).toHaveAttribute(
    "src",
    /stop\.alt\.webm$/,
  );
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
});

for (const country of ["fr", "de"] as const) {
  test(`keyboard only, with video: every scene offered in ${country} (end of phase 4)`, async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const m = MESSAGES[country].scenes;
    await page.goto(`/${country}/${country}/scenes`);
    const start = page.getByRole("button", { name: /^(Commencer les|Die) 6/ });
    await start.focus();
    await page.keyboard.press("Enter");
    const panel = dialog(page);
    for (let i = 1; i <= 6; i++) {
      await expect(panel.locator("video")).toBeVisible({ timeout: 20_000 });
      await expect(panel.locator("ul button").first()).toBeFocused({
        timeout: 20_000,
      });
      await page.keyboard.press("1");
      await expect(panel.getByRole("status")).toContainText(
        new RegExp(`${m.correct}|${m.incorrect}`),
        { timeout: 20_000 },
      );
      const next = panel.getByRole("button", {
        name: i === 6 ? m.finish : m.next,
      });
      await next.focus();
      await page.keyboard.press("Enter");
    }
    await expect(panel.getByRole("heading", { level: 2 })).toContainText(/ 6$/);
  });
}

test("text version: every scene of France, then the summary (F28, F33)", async ({
  page,
}) => {
  await page.goto("/fr/fr/scenes");
  await page.getByLabel(fr.textVersionChoice).check();
  await page.getByRole("button", { name: "Commencer les 6 scènes" }).click();
  const panel = dialog(page);
  for (let i = 1; i <= 6; i++) {
    await expect(panel.getByText(`Scène ${i} sur 6`)).toBeVisible();
    await expect(panel.locator("#scene-situation")).toBeVisible();
    await expect(panel.locator("video")).toHaveCount(0);
    await panel.locator("ul button").first().click();
    await expect(panel.getByRole("status")).toContainText(
      /Bonne décision|Mauvaise décision/,
    );
    await panel
      .getByRole("button", { name: i === 6 ? fr.finish : fr.next })
      .click();
  }
  await expect(panel.getByRole("heading", { level: 2 })).toContainText(
    /sur 6$/,
  );
  // The rule value is filled in, never a placeholder (rule 5).
  await expect(panel).not.toContainText("{{rule:");
});

test("exam mode: no correction, point or sound before the end (rule 6)", async ({
  page,
}) => {
  await page.goto("/fr/fr/scenes");
  await page.getByLabel(fr.modeExam).check();
  await page.getByLabel(fr.textVersionChoice).check();
  await page.getByRole("button", { name: "Commencer les 6 scènes" }).click();
  const panel = dialog(page);
  await panel.locator("ul button").first().click();
  await expect(panel.getByText("Scène 2 sur 6")).toBeVisible();
  await expect(panel.getByText(fr.correct)).toHaveCount(0);
  await expect(panel.getByText(fr.incorrect)).toHaveCount(0);
  await expect(panel.getByText(/\+\d+ points?/)).toHaveCount(0);
});

test("challenge mode: the decision is timed and time running out counts as no answer (F33)", async ({
  page,
}) => {
  await page.goto("/de/de/scenes");
  await page.getByLabel(de.modeChallenge).check();
  await page.getByLabel(de.textVersionChoice).check();
  await page.getByRole("button", { name: /^Rechts vor links/ }).click();
  const panel = dialog(page);
  await expect(panel.getByRole("timer")).toBeVisible();
  await expect(panel.getByRole("status")).toContainText(de.timeUp, {
    timeout: 15_000,
  });
});

test.describe("touch", () => {
  test.use({
    viewport: { width: 360, height: 800 },
    hasTouch: true,
    isMobile: true,
  });

  test("a German scene is played by touch (F29)", async ({ page }) => {
    await page.goto("/de/de/scenes");
    await page.getByRole("button", { name: /^Rechts abbiegen/ }).tap();
    const panel = dialog(page);
    await panel.getByRole("button", { name: de.skipToDecision }).tap();
    const n = await choiceNumber(page, /warte und lasse den Radfahrer/);
    await panel
      .locator("ul button")
      .nth(n - 1)
      .tap();
    await expect(panel.getByRole("status")).toContainText(de.correct, {
      timeout: 20_000,
    });
    await page.screenshot({
      path: "test-results/screens/scene-de-touch-360.png",
    });
  });
});

test("progress: points after a scene, game elements switch off separately (F31, F32)", async ({
  page,
}) => {
  await page.goto("/fr/fr/scenes");
  await page.getByLabel(fr.textVersionChoice).check();
  await page.getByRole("button", { name: /^Le passage piéton/ }).click();
  const panel = dialog(page);
  const n = await choiceNumber(page, /m'arrête avant le passage/);
  await panel
    .locator("ul button")
    .nth(n - 1)
    .click();
  await expect(panel.getByText("+30 points")).toBeVisible();
  await page.keyboard.press("Escape");

  await page.goto("/fr/fr/progress");
  const p = MESSAGES.fr.progress;
  await expect(page.getByRole("heading", { name: "Niveau 1" })).toBeVisible();
  await expect(page.getByText("30 points", { exact: true })).toBeVisible();
  await page.getByRole("switch", { name: p.settingGame }).uncheck();
  await expect(page.getByText(p.gameOff)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Niveau 1" })).toHaveCount(0);
  await expect(
    page.getByRole("switch", { name: p.settingSounds }),
  ).toBeChecked();
});

for (const colorScheme of ["light", "dark"] as const) {
  for (const viewport of [
    { width: 360, height: 800 },
    { width: 1440, height: 900 },
  ]) {
    test(`scene player at the decision, ${viewport.width}px ${colorScheme}: accessible`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ colorScheme });
      await page.goto("/de/de/scenes");
      await page.getByRole("button", { name: /^Rechts vor links/ }).click();
      const panel = dialog(page);
      const video = panel.locator("video");
      await expect
        .poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState))
        .toBeGreaterThan(0);
      await panel.getByRole("button", { name: de.skipToDecision }).click();
      // The decision frame is shown, not the first one.
      await expect
        .poll(() =>
          video.evaluate((v: HTMLVideoElement) => v.duration - v.currentTime),
        )
        .toBeLessThan(0.2);
      await expect(
        panel.getByRole("heading", { name: "Was tun Sie?" }),
      ).toBeVisible();
      const axe = await new AxeBuilder({ page })
        .include('[role="dialog"]')
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(axe.violations, JSON.stringify(axe.violations, null, 2)).toEqual(
        [],
      );
      const tooSmall = await panel.evaluate(
        (root) =>
          [...root.querySelectorAll("button")]
            .map((el) => el.getBoundingClientRect())
            .filter((b) => b.width > 1 && (b.width < 44 || b.height < 44))
            .length,
      );
      expect(tooSmall, "targets smaller than 44 × 44 px").toBe(0);
      await page.screenshot({
        path: `test-results/screens/scene-player-de-${viewport.width}-${colorScheme}.png`,
      });
    });
  }
}
