import { readdirSync } from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { afterAll, describe, expect, inject, it } from "vitest";
import { ENDPOINTS } from "@/api/contract";
import { openApiDocument } from "@/api/openapi";
import { connect } from "@/db/client";
import {
  learnerProgress,
  parentalConsents,
  sessions,
  users,
} from "@/db/schema";
import { addMonths } from "@/domains/comptes/domain/purge";
import { emptySnapshot } from "@/domains/comptes/domain/sync";
import {
  accountSummary,
  consentAgeOf,
  createSession,
  decideParentalConsent,
  deleteAccount,
  exportAccount,
  insertUser,
  inspectParentalConsent,
  inspectSignInLink,
  redeemSignInLink,
  requestParentalConsent,
  requestSignInLink,
  userForSession,
  type UserRow,
} from "@/domains/comptes/infra/accounts-repository";
import type { Mail, Mailer } from "@/domains/comptes/infra/mailer";
import { syncProgress } from "@/domains/comptes/infra/progress-repository";
import { runPurge } from "@/domains/comptes/infra/purge";
import { buildModuleManifest } from "@/offline/module-manifest";

const { db, close } = connect(inject("testDatabaseUrl"), 1);
afterAll(() => close());

const APP_URL = "http://localhost:8080";
const now = new Date("2026-12-22T10:00:00Z");

function recorder(): Mailer & { sent: Mail[] } {
  const sent: Mail[] = [];
  return { sent, send: async (mail) => void sent.push(mail) };
}

/** The token travels in the link's fragment, never to the server. */
function tokenIn(mail: Mail | undefined): string {
  const match = mail?.text.match(/#token=([\w-]+)/);
  if (!match) throw new Error("aucun lien dans le courriel");
  return match[1] as string;
}

let n = 0;
const address = () => `learner-${++n}-${Date.now()}@example.test`;

async function newUser(over: Partial<UserRow> = {}): Promise<UserRow> {
  const user = await insertUser(
    db,
    { residenceCountry: "fr", ageBand: "adult", locale: "fr" },
    address(),
    now,
  );
  if (Object.keys(over).length === 0) return user;
  const [updated] = await db
    .update(users)
    .set(over)
    .where(eq(users.id, user.id))
    .returning();
  return updated as UserRow;
}

describe("sign-in link (F12)", () => {
  it("creates the account with only an address, a country and an age band", async () => {
    const mailer = recorder();
    const email = address();
    expect(
      await requestSignInLink(db, mailer, {
        email,
        locale: "de",
        appUrl: APP_URL,
        now,
      }),
    ).toBe("sent");
    const mail = mailer.sent[0];
    expect(mail?.to).toBe(email);
    expect(mail?.text).toContain(`${APP_URL}/de/account/link#token=`);
    const token = tokenIn(mail);

    expect(await inspectSignInLink(db, token, now)).toEqual({
      state: "valid",
      known: false,
    });
    expect(await redeemSignInLink(db, { token, profile: null, now })).toEqual({
      ok: false,
      reason: "profile_required",
    });
    const result = await redeemSignInLink(db, {
      token,
      profile: { residenceCountry: "de", ageBand: "adult", locale: "de" },
      now,
    });
    expect(result).toMatchObject({ ok: true, created: true });
    // Used once only.
    expect(await redeemSignInLink(db, { token, profile: null, now })).toEqual({
      ok: false,
      reason: "invalid",
    });
  });

  it("signs an existing account in without asking anything else", async () => {
    const user = await newUser();
    const mailer = recorder();
    await requestSignInLink(db, mailer, {
      email: (user.email as string).toUpperCase(),
      locale: "fr",
      appUrl: APP_URL,
      now,
    });
    const token = tokenIn(mailer.sent[0]);
    expect((await inspectSignInLink(db, token, now)).known).toBe(true);
    expect(await redeemSignInLink(db, { token, profile: null, now })).toEqual({
      ok: true,
      userId: user.id,
      created: false,
    });
  });

  it("refuses an expired link and limits the links per hour", async () => {
    const mailer = recorder();
    const email = address();
    for (let i = 0; i < 5; i++)
      expect(
        await requestSignInLink(db, mailer, {
          email,
          locale: "en",
          appUrl: APP_URL,
          now,
        }),
      ).toBe("sent");
    expect(
      await requestSignInLink(db, mailer, {
        email,
        locale: "en",
        appUrl: APP_URL,
        now,
      }),
    ).toBe("rate_limited");
    const later = new Date(now.getTime() + 15 * 60 * 1000);
    expect(
      (await inspectSignInLink(db, tokenIn(mailer.sent[0]), later)).state,
    ).toBe("expired");
  });
});

describe("sessions", () => {
  it("records activity, cancels a deletion notice and expires", async () => {
    const user = await newUser({ purgeNoticeAt: now });
    const { token } = await createSession(db, user.id, now);
    const later = new Date(now.getTime() + 2 * 60 * 60 * 1000);
    const seen = await userForSession(db, token, later);
    expect(seen?.id).toBe(user.id);
    expect(seen?.purgeNoticeAt).toBeNull();
    const [stored] = await db.select().from(users).where(eq(users.id, user.id));
    expect(stored?.lastActiveAt.toISOString()).toBe(later.toISOString());
    const muchLater = new Date(later.getTime() + 31 * 24 * 60 * 60 * 1000);
    expect(await userForSession(db, token, muchLater)).toBeNull();
    expect(await userForSession(db, "not-a-session-token", now)).toBeNull();
  });
});

describe("parental consent (F13)", () => {
  it("uses the sourced age of the country of residence, 16 otherwise", async () => {
    expect(await consentAgeOf(db, "fr")).toEqual({ age: 15, sourced: true });
    expect(await consentAgeOf(db, "es")).toEqual({ age: 14, sourced: true });
    expect(await consentAgeOf(db, "de")).toEqual({ age: 16, sourced: false });
    expect(await consentAgeOf(db, "pt")).toEqual({ age: 16, sourced: false });
  });

  it("keeps nothing for a child until a parent agrees, then opens the account", async () => {
    const child = await insertUser(
      db,
      { residenceCountry: "es", ageBand: "under_consent_age", locale: "es" },
      address(),
      now,
    );
    expect(child.parentalConsent).toBe("pending");
    const mailer = recorder();
    expect(
      await requestParentalConsent(db, mailer, {
        user: child,
        parentEmail: "Parent@Example.test",
        locale: "es",
        appUrl: APP_URL,
        now,
      }),
    ).toBe("sent");
    const mail = mailer.sent[0];
    expect(mail?.to).toBe("parent@example.test");
    expect(mail?.text).toContain("14");
    expect(mail?.text).toContain(`${APP_URL}/es/parental-consent#token=`);
    const token = tokenIn(mail);

    expect(await inspectParentalConsent(db, token, now)).toEqual({
      state: "valid",
      residenceCountry: "es",
      age: 14,
      requestedAt: now.toISOString(),
    });
    expect(
      await decideParentalConsent(db, { token, decision: "grant", now }),
    ).toBe("granted");
    expect(
      await decideParentalConsent(db, { token, decision: "refuse", now }),
    ).toBe("invalid");
    const [stored] = await db
      .select()
      .from(users)
      .where(eq(users.id, child.id));
    expect(stored?.parentalConsent).toBe("granted");
  });

  it("deletes the account and its data when the parent refuses", async () => {
    const child = await insertUser(
      db,
      { residenceCountry: "fr", ageBand: "under_consent_age", locale: "fr" },
      address(),
      now,
    );
    const mailer = recorder();
    await requestParentalConsent(db, mailer, {
      user: child,
      parentEmail: "parent@example.test",
      locale: "fr",
      appUrl: APP_URL,
      now,
    });
    expect(
      await decideParentalConsent(db, {
        token: tokenIn(mailer.sent[0]),
        decision: "refuse",
        now,
      }),
    ).toBe("refused");
    expect(await db.select().from(users).where(eq(users.id, child.id))).toEqual(
      [],
    );
    expect(
      await db
        .select()
        .from(parentalConsents)
        .where(eq(parentalConsents.userId, child.id)),
    ).toEqual([]);
  });

  it("asks nothing of an adult, and limits the requests per day", async () => {
    const adult = await newUser();
    expect(
      await requestParentalConsent(db, recorder(), {
        user: adult,
        parentEmail: "p@example.test",
        locale: "fr",
        appUrl: APP_URL,
        now,
      }),
    ).toBe("not_needed");
    const child = await insertUser(
      db,
      { residenceCountry: "it", ageBand: "under_consent_age", locale: "it" },
      address(),
      now,
    );
    const input = {
      user: child,
      parentEmail: "p@example.test",
      locale: "it",
      appUrl: APP_URL,
      now,
    };
    for (let i = 0; i < 3; i++)
      expect(await requestParentalConsent(db, recorder(), input)).toBe("sent");
    expect(await requestParentalConsent(db, recorder(), input)).toBe(
      "rate_limited",
    );
  });
});

describe("progress with an account (F14)", () => {
  it("merges the copies of two devices on the server", async () => {
    const user = await newUser();
    const a = {
      ...emptySnapshot(),
      entries: [
        {
          itemId: "q1",
          theme: "traffic",
          correct: false,
          date: "2026-12-20",
          source: "practice" as const,
          at: 1,
        },
      ],
    };
    const b = {
      ...emptySnapshot(),
      entries: [
        {
          itemId: "q2",
          theme: "road",
          correct: true,
          date: "2026-12-21",
          source: "practice" as const,
          at: 2,
        },
      ],
    };
    await syncProgress(db, {
      userId: user.id,
      countryCode: "fr",
      snapshot: a,
      now,
    });
    const merged = await syncProgress(db, {
      userId: user.id,
      countryCode: "fr",
      snapshot: b,
      now,
    });
    expect(merged.entries.map((e) => e.itemId)).toEqual(["q1", "q2"]);
    expect(merged.deck).toEqual({ q1: { box: 1, due: "2026-12-20" } });
  });
});

describe("export and deletion (F15)", () => {
  it("exports every datum of the account, then deletes all of it", async () => {
    const user = await newUser();
    await syncProgress(db, {
      userId: user.id,
      countryCode: "de",
      snapshot: emptySnapshot(),
      now,
    });
    await createSession(db, user.id, now);

    const doc = await exportAccount(db, user, now);
    expect(doc.account.email).toBe(user.email);
    expect(doc.progress.de).toEqual(emptySnapshot());
    expect((await accountSummary(db, user)).consentAge).toBe(15);

    await deleteAccount(db, user.id);
    expect(await db.select().from(users).where(eq(users.id, user.id))).toEqual(
      [],
    );
    expect(
      await db.select().from(sessions).where(eq(sessions.userId, user.id)),
    ).toEqual([]);
    expect(
      await db
        .select()
        .from(learnerProgress)
        .where(eq(learnerProgress.userId, user.id)),
    ).toEqual([]);
  });
});

describe("purge of inactive accounts", () => {
  it("warns 30 days ahead, then deletes; spares active accounts", async () => {
    const day = 24 * 60 * 60 * 1000;
    const purgeDay = new Date("2031-01-01T03:00:00Z");
    // Every account created by the other tests is idle by then: start clean.
    await db.delete(users);
    const idle = await newUser({
      lastActiveAt: addMonths(new Date(purgeDay.getTime() + 30 * day), -24),
    });
    const active = await newUser({ lastActiveAt: purgeDay });
    const mailer = recorder();

    const first = await runPurge(db, mailer, {
      appUrl: APP_URL,
      now: purgeDay,
    });
    expect(first).toEqual({
      notified: 1,
      deletedInactive: 0,
      deletedConsentMissing: 0,
      noticesCleared: 0,
    });
    expect(mailer.sent[0]?.to).toBe(idle.email);
    expect(mailer.sent[0]?.text).toContain(`${APP_URL}/fr/account`);

    const second = await runPurge(db, recorder(), {
      appUrl: APP_URL,
      now: new Date(purgeDay.getTime() + 30 * day),
    });
    expect(second.deletedInactive).toBe(1);
    const left = await db.select({ id: users.id }).from(users);
    expect(left.map((u) => u.id)).toEqual([active.id]);
  });
});

describe("REST API documentation", () => {
  it("documents every route handler under /api/v1, and only those", () => {
    const root = path.join("src", "app", "api", "v1");
    const routes = readdirSync(root, { recursive: true, encoding: "utf8" })
      .filter((f) => f.endsWith("route.ts"))
      .map(
        (f) =>
          "/api/v1/" +
          path
            .dirname(f)
            .split(path.sep)
            .map((s) => s.replace(/^\[(.+)\]$/, "{$1}"))
            .join("/"),
      )
      .sort();
    expect([...new Set(ENDPOINTS.map((e) => e.path))].sort()).toEqual(routes);
    const doc = openApiDocument(APP_URL);
    expect(doc.openapi).toBe("3.1.0");
    expect(Object.keys(doc.paths)).toHaveLength(routes.length);
  });
});

describe("offline module (F08)", () => {
  it("lists the pages, the scene files and the videos in both formats", async () => {
    const m = await buildModuleManifest(db, "fr", "de", "development");
    expect(m.id).toBe("fr-de");
    expect(m.pages).toContain("/de/fr/lessons/speed-limits");
    expect(m.pages).toContain("/de/lessons/blind-spots?from=fr");
    expect(m.files.map((f) => f.url)).toContain(
      "/scenes/fr/stop-sign/manifest.json",
    );
    expect(m.videos.length).toBeGreaterThan(0);
    expect(m.videos.every((v) => v.webm.bytes > 0 && v.mp4.bytes > 0)).toBe(
      true,
    );
  });
});
