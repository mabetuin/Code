import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import { MESSAGES } from "./messages";

/**
 * Phase 5: accounts without password (F12), parental consent (F13),
 * progress kept in the account (F14), export and deletion (F15).
 * E-mails are read from Mailpit (make up), never sent for real.
 */
const MAILPIT = process.env.E2E_MAILPIT_URL ?? "http://localhost:8025";
const BASE = process.env.E2E_BASE_URL ?? "http://localhost:8080";
const fr = MESSAGES.fr.account;
const de = MESSAGES.de.account;

const unique = (name: string) =>
  `${name}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;

/** The text of the latest e-mail sent to `to`, waiting for it if needed. */
async function mailTo(request: APIRequestContext, to: string): Promise<string> {
  let id: string | undefined;
  await expect
    .poll(
      async () => {
        const r = await request.get(
          `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`,
        );
        const data = (await r.json()) as { messages: { ID: string }[] };
        id = data.messages[0]?.ID;
        return id;
      },
      { timeout: 15_000 },
    )
    .toBeTruthy();
  const message = await request.get(`${MAILPIT}/api/v1/message/${id}`);
  return ((await message.json()) as { Text: string }).Text;
}

function linkIn(text: string): string {
  const url = text.match(/https?:\/\/\S+#token=[\w-]+/)?.[0];
  expect(url, text).toBeTruthy();
  return url as string;
}

/** Signs up with an e-mail link and the given profile; ends on the account page. */
async function signUpByEmail(
  page: Page,
  locale: "fr" | "de",
  profile: { country: string; band: string },
): Promise<string> {
  const t = MESSAGES[locale].account;
  const email = unique("learner");
  await page.goto(`/${locale}/account`);
  await page.getByLabel(t.email).fill(email);
  await page.getByRole("button", { name: t.sendLink }).click();
  await expect(page.getByRole("status")).toContainText(email);
  await page.goto(linkIn(await mailTo(page.request, email)));
  await page.getByLabel(t.residence).selectOption(profile.country);
  await page.getByRole("radio", { name: profile.band }).check();
  await page.getByRole("button", { name: t.createAccount }).click();
  await expect(page).toHaveURL(new RegExp(`/${locale}/account$`));
  await expect(page.getByText(email)).toBeVisible();
  return email;
}

const putProgress = (page: Page, country: string) =>
  page.request.put(`/api/v1/progress/${country}`, {
    headers: { Origin: BASE },
    data: { snapshot: { entries: [], deck: {}, exams: [] } },
  });

test("e-mail link: account, progress on a second device, export and deletion (F12, F14, F15)", async ({
  page,
  browser,
}) => {
  // Progress made before having an account is kept.
  await page.goto("/fr/fr/progress");
  await page.evaluate(() =>
    window.localStorage.setItem(
      "code-route:progress:v1:fr",
      JSON.stringify([
        {
          itemId: "e2e-question",
          theme: "traffic",
          correct: true,
          date: "2026-12-22",
          source: "practice",
          at: 1,
        },
      ]),
    ),
  );
  const email = await signUpByEmail(page, "fr", {
    country: "fr",
    band: fr.bandAdult,
  });
  await expect(page.getByText(fr.bandAdult)).toBeVisible();

  // A second device signs in with a new link and receives the progress.
  const other = await browser.newContext();
  const second = await other.newPage();
  await second.goto("/fr/account");
  await second.getByLabel(fr.email).fill(email);
  await second.getByRole("button", { name: fr.sendLink }).click();
  await expect(second.getByRole("status")).toContainText(email);
  await second.goto(linkIn(await mailTo(second.request, email)));
  await expect(second.getByText(fr.linkKnown)).toBeVisible();
  await second.getByRole("button", { name: fr.signIn }).click();
  await expect(second).toHaveURL(/\/fr\/account$/);
  await second.goto("/fr/fr/progress");
  await expect(
    second.getByText(MESSAGES.fr.account.storageSynced),
  ).toBeVisible();
  await expect
    .poll(() =>
      second.evaluate(
        () => window.localStorage.getItem("code-route:progress:v1:fr") ?? "",
      ),
    )
    .toContain("e2e-question");

  // F15: export, a readable JSON file with every datum.
  await page.goto("/fr/account");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: fr.export }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^code-route-export-.*\.json$/);
  const exported = JSON.parse(readFileSync(await download.path(), "utf8"));
  expect(exported.account.email).toBe(email);
  expect(exported.account.residenceCountry).toBe("fr");
  expect(JSON.stringify(exported.progress.fr)).toContain("e2e-question");

  // F15: deletion, immediate, without assistance.
  await page.getByRole("button", { name: fr.delete }).click();
  await page.getByRole("button", { name: fr.deleteYes }).click();
  await expect(page.getByRole("status")).toHaveText(fr.deleted);
  expect((await page.request.get("/api/v1/account")).status()).toBe(401);
  // The other device's session is gone with the account.
  expect((await second.request.get("/api/v1/account")).status()).toBe(401);
  await other.close();
});

test("passkey: account without e-mail, sign out, sign back in (F12)", async ({
  page,
}) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });

  await page.goto("/de/account");
  await page.getByRole("link", { name: de.passkeyCreate }).click();
  await expect(page).toHaveURL(/\/de\/account\/passkey$/);
  await page.getByLabel(de.residence).selectOption("de");
  await page.getByRole("radio", { name: de.bandAdult }).check();
  await page.getByRole("button", { name: de.passkeyCreateSubmit }).click();
  await expect(page).toHaveURL(/\/de\/account$/);
  await expect(page.getByText(de.noEmail)).toBeVisible();
  await expect(page.getByText(/^Passkey hinzugefügt am/)).toBeVisible();

  // The only passkey of an account without e-mail cannot be removed.
  await page
    .getByRole("button", { name: new RegExp(`^${de.passkeyRemove}`) })
    .click();
  await expect(page.getByText(de.error_last_sign_in_method)).toBeVisible();

  await page.getByRole("button", { name: de.signOut }).click();
  await expect(page.getByRole("button", { name: de.sendLink })).toBeVisible();
  await page.getByRole("button", { name: de.passkeySignIn }).click();
  await expect(page.getByText(de.noEmail)).toBeVisible();
});

test("parental consent: nothing kept for a child until a parent agrees; refusal deletes (F13)", async ({
  page,
  browser,
}) => {
  // France: 15 years (loi Informatique et libertés, art. 45).
  await signUpByEmail(page, "fr", {
    country: "fr",
    band: "Moins de 15 ans",
  });
  await expect(
    page.getByRole("heading", { name: fr.consentTitle }),
  ).toBeVisible();
  await expect(page.getByText(/moins de 15 ans : un parent/)).toBeVisible();
  const refused = await putProgress(page, "fr");
  expect(refused.status()).toBe(403);
  expect(await refused.json()).toEqual({ error: "parental_consent_pending" });

  const parentEmail = unique("parent");
  await page.getByLabel(fr.parentEmail).fill(parentEmail);
  await page.getByRole("button", { name: fr.consentSend }).click();
  await expect(page.getByText(fr.consentSent)).toBeVisible();

  const parentContext = await browser.newContext();
  const parent = await parentContext.newPage();
  const mail = await mailTo(parent.request, parentEmail);
  expect(mail).toContain("moins de 15 ans");
  await parent.goto(linkIn(mail));
  await expect(
    parent.getByText(/moins de 15 ans \(pays de résidence : France\)/),
  ).toBeVisible();
  const axe = await new AxeBuilder({ page: parent })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(axe.violations).toEqual([]);
  await parent.screenshot({
    path: "test-results/screens/consent-fr.png",
    fullPage: true,
  });
  await parent.getByRole("button", { name: MESSAGES.fr.consent.grant }).click();
  await expect(parent.getByRole("status")).toHaveText(
    MESSAGES.fr.consent.granted,
  );

  await page.reload();
  await expect(page.getByText(fr.consentGranted)).toBeVisible();
  expect((await putProgress(page, "fr")).status()).toBe(200);

  // Spain: 14 years (LO 3/2018, art. 7). The parent refuses: the account is deleted.
  const childContext = await browser.newContext();
  const child = await childContext.newPage();
  await signUpByEmail(child, "fr", { country: "es", band: "Moins de 14 ans" });
  const secondParent = unique("parent");
  await child.getByLabel(fr.parentEmail).fill(secondParent);
  await child.getByRole("button", { name: fr.consentSend }).click();
  await expect(child.getByText(fr.consentSent)).toBeVisible();
  await parent.goto(linkIn(await mailTo(parent.request, secondParent)));
  await parent
    .getByRole("button", { name: MESSAGES.fr.consent.refuse })
    .click();
  await expect(parent.getByRole("status")).toHaveText(
    MESSAGES.fr.consent.refused,
  );
  expect((await child.request.get("/api/v1/account")).status()).toBe(401);

  await parentContext.close();
  await childContext.close();
});

test("the API is documented (OpenAPI) and refuses requests from another site", async ({
  request,
}) => {
  const doc = await (await request.get("/api/v1/openapi.json")).json();
  expect(doc.openapi).toBe("3.1.0");
  expect(Object.keys(doc.paths)).toContain("/api/v1/account/export");
  const forged = await request.post("/api/v1/auth/email", {
    headers: { Origin: "https://attacker.example" },
    data: { email: "x@example.test", locale: "fr" },
  });
  expect(forged.status()).toBe(403);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`signed-in account page, German, 360 and 1440 px (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await signUpByEmail(page, "de", {
      country: "de",
      band: "Unter 16 Jahren",
    });
    for (const width of [360, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const axe = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(axe.violations, JSON.stringify(axe.violations, null, 2)).toEqual(
        [],
      );
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0);
      await page.screenshot({
        path: `test-results/screens/account-signed-in-de-${width}-${colorScheme}.png`,
        fullPage: true,
      });
    }
  });
}
