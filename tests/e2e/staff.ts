import { expect, type APIRequestContext, type Page } from "@playwright/test";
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
export async function signInByEmail(page: Page, email: string) {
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
    await page.getByRole("radio", { name: fr.bandAdult }).check();
    await create.click();
  } else {
    await signIn.click();
  }
  await expect(page).toHaveURL(/\/fr\/account$/);
}
