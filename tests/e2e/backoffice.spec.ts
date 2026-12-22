import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import {
  expect,
  test,
  type Browser,
  type BrowserContext,
  type Locator,
  type Page,
} from "@playwright/test";
import { MESSAGES } from "./messages";
import { signInByEmail, uniqueEmail } from "./staff";

/**
 * Phase 6 exit condition: a full editorial cycle tested with each role
 * (administrator, author, expert, translator, reviewer), then a visitor's
 * error report answered by the expert (F20 to F25). The back-office is in
 * French; the visitor's pages are in German.
 *
 * The test works on the demonstration lesson "alcohol" (France) of the
 * development database and puts it back as loaded at the end: the source is
 * restored from version 1 and the German translation is withdrawn.
 */
test.describe.configure({ mode: "serial" });

const de = MESSAGES.de.report;
const run = Date.now().toString(36);
const PAGE = "/de/fr/lessons/alcohol";

type Person = { context: BrowserContext; page: Page; email: string };
const people = {} as Record<
  "admin" | "author" | "expert" | "translator" | "reviewer" | "visitor",
  Person
>;
let contentUrl = "";
let reportUrl = "";
let trackingUrl = "";

async function person(browser: Browser, email: string | null): Promise<Person> {
  const context = await browser.newContext();
  const page = await context.newPage();
  if (email) await signInByEmail(page, email);
  return { context, page, email: email ?? "" };
}

/**
 * The seeded administrator keeps its session between local runs (file in
 * .playwright-auth/, never committed): sign-in links are limited to 5 an hour
 * per address, and the limit is not bypassed.
 */
const ADMIN_STATE = ".playwright-auth/admin.json";
async function administrator(browser: Browser): Promise<Person> {
  const email = "admin@demo.test";
  if (existsSync(ADMIN_STATE)) {
    const context = await browser.newContext({ storageState: ADMIN_STATE });
    const page = await context.newPage();
    if ((await page.request.get("/api/v1/account")).ok()) {
      return { context, page, email };
    }
    await context.close();
  }
  const admin = await person(browser, email);
  mkdirSync(dirname(ADMIN_STATE), { recursive: true });
  await admin.context.storageState({ path: ADMIN_STATE });
  return admin;
}

const notice = (page: Page) => {
  const main = page.getByRole("main");
  return main.getByRole("status").or(main.getByRole("alert"));
};
/**
 * Submits a back-office form and waits for the server's answer: the notice
 * of the previous action may still show the same text until the page is
 * rendered again.
 */
async function press(page: Page, button: Locator) {
  const answered = page.waitForResponse(
    (r) => r.request().method() === "POST" && r.url().includes("/admin"),
  );
  await button.click();
  await answered;
  await page.waitForLoadState();
}

const row = (page: Page, language: string): Locator =>
  page
    .locator("section[aria-labelledby=langues] > ul > li")
    .filter({ has: page.getByText(language, { exact: true }) });

test.afterAll(async () => {
  // The accounts made for the test delete themselves (F15): their roles go
  // with them, and the history shows "compte supprimé".
  for (const name of ["author", "expert", "translator", "reviewer"] as const) {
    const p = people[name];
    if (!p) continue;
    await p.page.request.delete("/api/v1/account", {
      headers: { Origin: new URL(p.page.url()).origin },
      data: { confirm: true },
    });
  }
  for (const p of Object.values(people)) await p.context.close();
});

test("full editorial cycle with each role (F20 to F25)", async ({
  browser,
}) => {
  test.setTimeout(240_000);

  // Administrator: the seeded demo account; the others are new accounts.
  people.admin = await administrator(browser);
  for (const name of ["author", "expert", "translator", "reviewer"] as const) {
    people[name] = await person(browser, uniqueEmail(name));
  }

  await test.step("an account without role cannot use the back-office", async () => {
    const { page } = people.author;
    await page.goto("/admin");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Aucun rôle éditorial",
    );
  });

  await test.step("the administrator grants a role by country or by language", async () => {
    const { page } = people.admin;
    await page.goto("/admin/staff");
    const grants = [
      { who: people.author, role: "Rédaction", country: "fr", locale: "" },
      {
        who: people.expert,
        role: "Expertise nationale",
        country: "fr",
        locale: "",
      },
      { who: people.translator, role: "Traduction", country: "", locale: "de" },
      {
        who: people.reviewer,
        role: "Relecture de la traduction",
        country: "",
        locale: "de",
      },
    ];
    for (const g of grants) {
      await page.getByLabel("Adresse du compte").fill(g.who.email);
      await page
        .getByRole("combobox", { name: /^Rôle/ })
        .selectOption({ label: g.role });
      await page
        .getByLabel("Pays (rédaction, expertise)")
        .selectOption(g.country || { label: "Aucun" });
      await page
        .getByLabel("Langue (traduction, relecture)")
        .selectOption(g.locale || { label: "Aucune" });
      await press(
        page,
        page.getByRole("button", { name: "Attribuer le rôle" }),
      );
      await expect(notice(page)).toHaveText("Rôle attribué.");
      await expect(
        page
          .getByRole("main")
          .getByRole("listitem")
          .filter({ hasText: g.who.email }),
      ).toContainText(g.role);
    }
    // A role needs its scope: an expert without a country is refused.
    await page.getByLabel("Adresse du compte").fill(people.author.email);
    await page
      .getByRole("combobox", { name: /^Rôle/ })
      .selectOption({ label: "Expertise nationale" });
    await page
      .getByLabel("Pays (rédaction, expertise)")
      .selectOption({ label: "Aucun" });
    await press(page, page.getByRole("button", { name: "Attribuer le rôle" }));
    await expect(notice(page)).toContainText("Choisissez un pays");
  });

  await test.step("the author writes a new source text and submits it, without validating", async () => {
    const { page } = people.author;
    await page.goto("/admin/contents?scope=fr&kind=lesson");
    await page.getByRole("link", { name: "alcohol", exact: true }).click();
    await page.waitForURL(/\/admin\/contents\/[0-9a-f-]{36}$/);
    contentUrl = page.url();
    const french = row(page, "Français");
    await french.getByRole("link", { name: "Modifier" }).click();
    const title = page.getByLabel("Titre", { exact: true });
    await title.fill(`${await title.inputValue()} (${run})`);
    await page
      .getByRole("button", { name: "Enregistrer un brouillon" })
      .click();
    await expect(notice(page)).toHaveText(
      "Nouvelle version enregistrée en brouillon.",
    );
    await row(page, "Français")
      .getByRole("button", { name: "Envoyer en relecture" })
      .click();
    await expect(notice(page)).toHaveText("Version envoyée en relecture.");
    await expect(page.getByRole("button", { name: "Valider" })).toHaveCount(0);
  });

  await test.step("the country's expert validates and publishes it", async () => {
    const { page } = people.expert;
    await page.goto("/admin");
    await expect(
      page.getByRole("link", { name: /alcohol.*Français/ }),
    ).toBeVisible();
    await page.goto(contentUrl);
    await row(page, "Français")
      .getByRole("button", { name: "Valider" })
      .click();
    await expect(notice(page)).toHaveText("Version validée.");
    await row(page, "Français")
      .getByRole("button", { name: "Publier" })
      .click();
    await expect(notice(page)).toHaveText("Version publiée.");
  });

  await test.step("the translator translates into German and submits", async () => {
    const { page } = people.translator;
    await page.goto(contentUrl);
    const german = row(page, "Allemand");
    if ((await german.count()) > 0) {
      await german.getByRole("link", { name: "Modifier" }).click();
    } else {
      await page.getByRole("link", { name: "Traduire en allemand" }).click();
    }
    await page.waitForURL(/\/edit\?locale=de$/);
    await expect(
      page.getByRole("button", { name: "Enregistrer un brouillon" }),
    ).toBeVisible();
    const fields = page.locator("form [name^='text:']");
    const count = await fields.count();
    expect(count).toBeGreaterThan(3);
    for (let i = 0; i < count; i++) {
      const field = fields.nth(i);
      const sourceId = await field.getAttribute("aria-describedby");
      const source = await page.locator(`[id="${sourceId}"]`).innerText();
      await field.fill(`[DE ${run}] ${source}`);
    }
    await page
      .getByRole("button", { name: "Enregistrer un brouillon" })
      .click();
    await expect(notice(page)).toHaveText(
      "Nouvelle version enregistrée en brouillon.",
    );
    await row(page, "Allemand")
      .getByRole("button", { name: "Envoyer en relecture" })
      .click();
    await expect(notice(page)).toHaveText("Version envoyée en relecture.");
    await expect(
      row(page, "Allemand").getByRole("button", { name: "Valider" }),
    ).toHaveCount(0);
  });

  await test.step("the native reviewer reads the translation, without validating or publishing", async () => {
    const { page } = people.reviewer;
    await page.goto(contentUrl);
    await row(page, "Allemand")
      .getByRole("button", { name: "Valider la relecture" })
      .click();
    await expect(notice(page)).toHaveText(
      "Traduction relue : l'expert du pays doit maintenant la valider.",
    );
    await expect(row(page, "Allemand")).toContainText("Relu, à valider");
    await expect(
      row(page, "Allemand").getByRole("button", { name: /Valider|Publier/ }),
    ).toHaveCount(0);
  });

  await test.step("the expert validates then publishes the translation; the visitor reads it", async () => {
    const { page } = people.expert;
    await page.goto(contentUrl);
    await row(page, "Allemand")
      .getByRole("button", { name: "Valider", exact: true })
      .click();
    await expect(notice(page)).toHaveText("Version validée.");
    await press(
      page,
      row(page, "Allemand").getByRole("button", { name: "Publier" }),
    );
    await expect(notice(page)).toHaveText("Version publiée.");
    const visitor =
      people.visitor ?? (people.visitor = await person(browser, null));
    await visitor.page.goto(PAGE);
    await expect(visitor.page.getByRole("heading", { level: 1 })).toContainText(
      `[DE ${run}]`,
    );
  });

  await test.step("the history lists every act with its author (F24)", async () => {
    const { page } = people.expert;
    await page.goto(contentUrl);
    const history = page.locator("section[aria-labelledby=historique] li");
    await expect(
      history.filter({ hasText: `Publication (Allemand` }).first(),
    ).toContainText(people.expert.email);
    await expect(
      history.filter({ hasText: "Envoi en relecture (Français" }).first(),
    ).toContainText(people.author.email);
  });

  await test.step("a rule change is scheduled by the author, validated then retired by the expert (F20, F21)", async () => {
    const author = people.author.page;
    await author.goto("/admin/rules?country=fr");
    const rule = author.locator('[id="equipment.triangle_distance"]');
    await rule.getByText("Programmer un changement").click();
    await rule.getByLabel("Nombre", { exact: true }).fill("50");
    await rule.getByLabel("Entrée en vigueur").fill("2099-01-01");
    await rule
      .getByLabel("Adresse de la source officielle (https)")
      .fill("https://example.test/e2e");
    await rule
      .getByLabel("Référence du texte")
      .fill(`Scénario de test ${run}, pas une règle réelle`);
    await rule.getByRole("button", { name: "Programmer en brouillon" }).click();
    await expect(notice(author)).toHaveText(
      "Changement programmé en brouillon.",
    );
    await expect(
      author.getByRole("heading", { name: /Contenus qui citent/ }),
    ).toBeVisible();
    await expect(
      author.getByRole("button", { name: "Valider cette version" }),
    ).toHaveCount(0);

    const expert = people.expert.page;
    await expert.goto("/admin/rules?country=fr");
    const version = expert
      .locator('[id="equipment.triangle_distance"] li')
      .filter({ hasText: "1 janvier 2099" })
      .filter({ hasText: run });
    await version
      .getByRole("button", { name: "Valider cette version" })
      .click();
    await expect(notice(expert)).toHaveText("Version de la règle validée.");
    await expert
      .locator('[id="equipment.triangle_distance"] li')
      .filter({ hasText: run })
      .getByRole("button", { name: "Retirer" })
      .click();
    await expect(notice(expert)).toHaveText("Version de la règle retirée.");
  });

  await test.step("the translator exports and re-imports XLIFF 2.0", async () => {
    const { page } = people.translator;
    await page.goto("/admin/translations");
    const exporting = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Télécharger le fichier XLIFF" })
      .click();
    const download = await exporting;
    const xml = readFileSync(await download.path(), "utf8");
    expect(xml).toContain('version="2.0" srcLang="fr" trgLang="de"');
    expect(xml).toContain('original="lesson/fr/alcohol"');
    expect(xml).toContain(`[DE ${run}]`);
    await page.getByLabel("Fichier XLIFF 2.0").setInputFiles({
      name: "fr-de.xlf",
      mimeType: "application/xliff+xml",
      buffer: Buffer.from(xml),
    });
    await page.getByRole("button", { name: "Importer" }).click();
    await expect(page.getByRole("status")).toContainText(
      "lesson/fr/alcohol : inchangé",
    );
  });

  await test.step("a visitor reports an error in German and follows it (F25)", async () => {
    const { page } = people.visitor;
    await page.goto(PAGE);
    await page.getByRole("link", { name: MESSAGES.de.footer.report }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(de.title);
    await expect(page.getByText(PAGE, { exact: true })).toBeVisible();
    await page.getByRole("radio", { name: de.categories.translation }).check();
    await page
      .getByLabel(de.message)
      .fill(`Die Übersetzung ${run} ist noch nicht geprüft.`);
    await page.getByRole("button", { name: de.send }).click();
    await expect(page.getByRole("status")).toContainText(de.sent);
    await page.getByRole("link", { name: de.follow }).click();
    await expect(page).toHaveURL(/\/de\/report\/[\w-]{20,}$/);
    trackingUrl = page.url();
    await expect(
      page.getByText(de.statuses.received, { exact: true }),
    ).toBeVisible();
  });

  await test.step("the expert answers; the visitor sees the public answer", async () => {
    const { page } = people.expert;
    await page.goto("/admin/reports");
    await page
      .getByRole("link", { name: `Traduction · ${PAGE}` })
      .first()
      .click();
    await page.waitForURL(/\/admin\/reports\/[0-9a-f-]{36}$/);
    reportUrl = page.url();
    await expect(page.getByText(`Die Übersetzung ${run}`)).toBeVisible();
    await page.getByLabel("Nouvel état").selectOption("fixed");
    await page
      .getByLabel("Réponse publique")
      .fill(`Danke, korrigiert (${run}).`);
    await page.getByRole("button", { name: "Enregistrer la réponse" }).click();
    await expect(notice(page)).toContainText("Réponse enregistrée");

    const visitor = people.visitor.page;
    await visitor.goto(trackingUrl);
    await expect(
      visitor.getByText(de.statuses.fixed, { exact: true }),
    ).toBeVisible();
    await expect(
      visitor.getByText(`Danke, korrigiert (${run}).`),
    ).toBeVisible();
  });

  await test.step("a request from another site is refused", async () => {
    const response = await people.visitor.page.request.post("/api/v1/reports", {
      headers: { Origin: "https://evil.example" },
      data: {
        pagePath: PAGE,
        category: "other",
        message: "Cross-site request.",
      },
    });
    expect(response.status()).toBe(403);
  });

  await test.step("the demonstration lesson is put back as loaded", async () => {
    const expert = people.expert.page;
    await expert.goto(contentUrl);
    await row(expert, "Allemand")
      .getByRole("button", { name: "Retirer de la publication" })
      .click();
    await expect(notice(expert)).toHaveText(
      "Version retirée de la publication.",
    );
    const author = people.author.page;
    await author.goto(contentUrl);
    await author
      .locator("section[aria-labelledby=versions] li")
      .filter({ hasText: /^Français 1(?!\d)/ })
      .getByRole("button", { name: "Restaurer la version 1" })
      .click();
    await expect(notice(author)).toHaveText(
      "Ancienne version restaurée en nouveau brouillon.",
    );
    await people.visitor.page.goto(PAGE);
    await expect(
      people.visitor.page.getByRole("heading", { level: 1 }),
    ).not.toContainText(`[DE ${run}]`);
  });
});

const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 1440, height: 900 },
];

test("back-office and report screens: 360 and 1440 px, both themes, axe-core", async () => {
  test.setTimeout(240_000);
  expect(contentUrl, "the cycle test must run first").not.toBe("");
  const screens: { slug: string; who: Person; path: string }[] = [
    { slug: "admin-todo", who: people.expert, path: "/admin" },
    {
      slug: "admin-contents",
      who: people.expert,
      path: "/admin/contents?scope=fr&kind=lesson",
    },
    { slug: "admin-content", who: people.expert, path: contentUrl },
    {
      slug: "admin-edit-de",
      who: people.translator,
      path: `${contentUrl}/edit?locale=de`,
    },
    {
      slug: "admin-rules",
      who: people.expert,
      path: "/admin/rules?country=fr",
    },
    {
      slug: "admin-translations",
      who: people.translator,
      path: "/admin/translations",
    },
    { slug: "admin-reports", who: people.expert, path: "/admin/reports" },
    { slug: "admin-report", who: people.expert, path: reportUrl },
    { slug: "admin-staff", who: people.admin, path: "/admin/staff" },
    {
      slug: "report-form-de",
      who: people.visitor,
      path: `/de/report?page=${encodeURIComponent(PAGE)}`,
    },
    { slug: "report-tracking-de", who: people.visitor, path: trackingUrl },
  ];
  for (const { slug, who, path } of screens) {
    for (const viewport of VIEWPORTS) {
      for (const colorScheme of ["light", "dark"] as const) {
        const { page } = who;
        await page.setViewportSize(viewport);
        await page.emulateMedia({ colorScheme });
        await page.goto(path);
        const axe = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        expect(
          axe.violations,
          `${slug}: ${JSON.stringify(axe.violations, null, 2)}`,
        ).toEqual([]);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(
          overflow,
          `${slug}: horizontal overflow (px)`,
        ).toBeLessThanOrEqual(0);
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
});
