import { existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import {
  expect,
  type APIRequestContext,
  type Browser,
  type BrowserContext,
  type Page,
} from "@playwright/test";
import { MESSAGES } from "./messages";

/** E-mails are read from Mailpit (make up), never sent for real. */
const MAILPIT = process.env.E2E_MAILPIT_URL ?? "http://localhost:8025";
const fr = MESSAGES.fr.account;

export const uniqueEmail = (name: string) =>
  `${name}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;

async function forgetMails(request: APIRequestContext, to: string) {
  await request.delete(
    `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`,
  );
}

async function linkSentTo(request: APIRequestContext, to: string) {
  let id: string | undefined;
  await expect
    .poll(
      async () => {
        const r = await request.get(
          `${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`,
        );
        id = ((await r.json()) as { messages: { ID: string }[] }).messages[0]
          ?.ID;
        return id;
      },
      { timeout: 15_000 },
    )
    .toBeTruthy();
  const message = await request.get(`${MAILPIT}/api/v1/message/${id}`);
  const text = ((await message.json()) as { Text: string }).Text;
  const url = text.match(/https?:\/\/\S+#token=[\w-]+/)?.[0];
  expect(url, text).toBeTruthy();
  return url as string;
}

/**
 * Signs in by e-mail link, in French. A new address gets an adult account
 * living in France; an existing one (seeded demo staff) just signs in.
 */
export async function signInByEmail(
  page: Page,
  email: string,
  band: string = fr.bandAdult,
) {
  await forgetMails(page.request, email);
  await page.goto("/fr/account");
  await page.getByLabel(fr.email).fill(email);
  await page.getByRole("button", { name: fr.sendLink }).click();
  await expect(page.getByRole("status")).toContainText(email);
  await page.goto(await linkSentTo(page.request, email));
  const create = page.getByRole("button", { name: fr.createAccount });
  const signIn = page.getByRole("button", { name: fr.signIn, exact: true });
  await expect(create.or(signIn)).toBeVisible();
  if (await create.isVisible()) {
    await page.getByLabel(fr.residence).selectOption("fr");
    await page.getByRole("radio", { name: band }).check();
    await create.click();
  } else {
    await signIn.click();
  }
  await expect(page).toHaveURL(/\/fr\/account$/);
}

export type Person = { context: BrowserContext; page: Page; email: string };

/** A browser context, signed in when an address is given (adult by default). */
export async function person(
  browser: Browser,
  email: string | null,
  band?: string,
): Promise<Person> {
  const context = await browser.newContext();
  const page = await context.newPage();
  if (email) await signInByEmail(page, email, band);
  return { context, page, email: email ?? "" };
}

/**
 * The seeded administrator keeps its session between local runs (file in
 * .playwright-auth/, never committed): sign-in links are limited to 5 an hour
 * per address, and the limit is not bypassed.
 */
const ADMIN_STATE = ".playwright-auth/admin.json";
export async function administrator(browser: Browser): Promise<Person> {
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
