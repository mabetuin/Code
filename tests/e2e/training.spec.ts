import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { MESSAGES } from "./messages";

/** Phase 3: practice, mock exam, placement and review, on the demo content. */

const deckSize = (page: Page, country: string) =>
  page.evaluate(
    (c) =>
      Object.keys(
        JSON.parse(localStorage.getItem(`code-route:review:v1:${c}`) ?? "{}"),
      ).length,
    country,
  );

async function answerCurrent(page: Page) {
  // Pick the first option, whatever the question type.
  await page.locator("fieldset input").first().check();
}

test("practice by theme corrects, explains and feeds the review deck (F04, F06)", async ({
  page,
}) => {
  await page.goto("/fr/fr/practice");
  await page.getByRole("link", { name: /Le conducteur/ }).click();
  await expect(page).toHaveURL(/\/fr\/fr\/practice\/driver$/);
  await expect(page.getByText(/^Question 1 sur \d+$/)).toBeVisible();

  const check = page.getByRole("button", { name: MESSAGES.fr.training.check });
  await expect(check).toBeDisabled();
  await answerCurrent(page);
  await check.click();

  const feedback = page.getByRole("status");
  await expect(feedback).toContainText(/Bonne réponse|Réponse incorrecte/);
  const wrong = (await feedback.textContent())?.includes("Réponse incorrecte");
  expect(await deckSize(page, "fr")).toBe(wrong ? 1 : 0);
  await page.getByRole("button", { name: MESSAGES.fr.training.next }).click();
  await expect(page.getByText(/^Question 2 sur \d+$/)).toBeVisible();
});

test("the French mock exam follows the official format and explains a failure (F05)", async ({
  page,
}) => {
  await page.goto("/fr/fr/exam");
  await expect(page.getByText("40 questions", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Réussite à partir de 35 bonnes réponses sur 40."),
  ).toBeVisible();
  await expect(page.getByText(/^Durée à confirmer/)).toBeVisible();
  await expect(page.getByRole("link", { name: /fiche F33694/ })).toBeVisible();

  await page.getByRole("button", { name: MESSAGES.fr.exam.start }).click();
  await expect(page.getByRole("timer")).toHaveCount(0); // no sourced duration, no timer
  await expect(page.getByText("Question 1 sur 40")).toBeVisible();
  await page.getByRole("button", { name: MESSAGES.fr.exam.submit }).click();
  await expect(page.getByRole("alertdialog")).toContainText(
    "40 questions sont sans réponse.",
  );
  await page.getByRole("button", { name: MESSAGES.fr.exam.confirm }).click();

  const result = page.getByRole("status");
  await expect(result).toContainText(MESSAGES.fr.exam.failed);
  await expect(result).toContainText(
    "0 bonnes réponses : il en faut au moins 35.",
  );
  await expect(page.locator("li[data-correct]")).toHaveCount(40);
  // No game element and no ad in a mock exam (rule 6).
  await expect(page.locator("main")).not.toContainText(
    /badge|niveau \d|Publicité/i,
  );

  // Every unanswered question is now due for review.
  expect(await deckSize(page, "fr")).toBe(40);
  await page.goto("/fr/fr/review");
  await expect(page.getByRole("status")).toHaveText("40 questions à revoir");
});

test("the German mock exam shows the penalty rule and the critical-question rule", async ({
  page,
}) => {
  await page.goto("/de/de/exam");
  await expect(page.getByText("30 Fragen", { exact: true })).toBeVisible();
  await expect(page.getByText(/höchstens 10 Fehlerpunkten/)).toBeVisible();
  await expect(
    page.getByText(/2 falsch beantwortete Fragen mit 5 Punkten/),
  ).toBeVisible();
});

test("the Spanish mock exam has a timer from the sourced duration", async ({
  page,
}) => {
  await page.goto("/es/es/exam");
  await expect(page.getByText("Duración: 30 minutos")).toBeVisible();
  await expect(
    page.getByText(/máximo del 10 % de errores, es decir, 3 errores de 30/),
  ).toBeVisible();
  await page.getByRole("button", { name: MESSAGES.es.exam.start }).click();
  await expect(page.getByRole("timer")).toContainText(/(30:00|29:5\d)/);
});

test("the Italian mock exam asks true/false questions only", async ({
  page,
}) => {
  await page.goto("/it/it/exam");
  await expect(page.getByText("Durata: 20 minuti")).toBeVisible();
  await page.getByRole("button", { name: MESSAGES.it.exam.start }).click();
  await expect(
    page.getByRole("radio", { name: MESSAGES.it.training.true }),
  ).toBeVisible();
  await expect(
    page.getByRole("radio", { name: MESSAGES.it.training.false }),
  ).toBeVisible();
  await expect(page.locator("fieldset input[type=checkbox]")).toHaveCount(0);
});

test("the Dutch mock exam has 50 questions and needs 44 right", async ({
  page,
}) => {
  await page.goto("/nl/nl/exam");
  await expect(page.getByText("50 vragen", { exact: true })).toBeVisible();
  await expect(
    page.getByText("Geslaagd vanaf 44 goede antwoorden van de 50."),
  ).toBeVisible();
});

test("the placement test proposes an explained path (F02)", async ({
  page,
}) => {
  await page.goto("/en/de/placement");
  await expect(page.getByText("Question 1 of 20")).toBeVisible();
  for (let i = 0; i < 20; i++) {
    await answerCurrent(page);
    await page
      .getByRole("button", {
        name:
          i === 19 ? MESSAGES.en.training.finish : MESSAGES.en.training.next,
      })
      .click();
  }
  await expect(
    page.getByRole("heading", { name: MESSAGES.en.training.pathTitle }),
  ).toBeVisible();
  await expect(
    page.getByText(/A theme is mastered from 80% right answers/),
  ).toBeVisible();
  await expect(page.locator("ol > li")).toHaveCount(8);
});

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function expectAccessible(page: Page, shot: string) {
  const axe = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  expect(axe.violations, JSON.stringify(axe.violations, null, 2)).toEqual([]);
  await page.screenshot({
    path: `test-results/screens/${shot}.png`,
    fullPage: true,
  });
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`exam running, exam report and practice feedback are accessible (${colorScheme})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.emulateMedia({ colorScheme });

    await page.goto("/de/es/exam");
    await page.getByRole("button", { name: MESSAGES.de.exam.start }).click();
    await answerCurrent(page);
    await expectAccessible(page, `exam-running-de-es-360-${colorScheme}`);

    await page.getByRole("button", { name: MESSAGES.de.exam.submit }).click();
    await page.getByRole("button", { name: MESSAGES.de.exam.confirm }).click();
    await expect(page.getByRole("status")).toContainText(
      MESSAGES.de.exam.failed,
    );
    await expectAccessible(page, `exam-report-de-es-360-${colorScheme}`);

    await page.goto("/de/de/practice/users");
    await answerCurrent(page);
    await page
      .getByRole("button", { name: MESSAGES.de.training.check })
      .click();
    await expect(page.getByRole("status")).toBeVisible();
    await expectAccessible(page, `practice-feedback-de-360-${colorScheme}`);
  });
}
