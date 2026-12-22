import { and, count, eq, gt, lt } from "drizzle-orm";
import type { Database } from "@/db/client";
import {
  consentAges,
  learnerProgress,
  magicLinks,
  parentalConsents,
  passkeys,
  sessions,
  users,
  webauthnChallenges,
} from "@/db/schema";
import {
  consentAgeFor,
  needsParentalConsent,
  type AgeBand,
} from "../domain/age";
import { buildExport, type AccountExport } from "../domain/export";
import {
  CONSENT_LINK_TTL_MS,
  LINK_TTL_MS,
  MAX_CONSENT_REQUESTS_PER_DAY,
  SESSION_TTL_MS,
  TOUCH_INTERVAL_MS,
  canRequestLink,
  linkState,
  normaliseEmail,
} from "../domain/links";
import { learnerSnapshotSchema, type SyncedPrefs } from "../domain/sync";
import { parentalConsentMail, signInMail } from "./emails";
import type { Mailer } from "./mailer";
import { hashToken, newToken } from "./tokens";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export type Profile = {
  residenceCountry: string;
  ageBand: AgeBand;
  locale: string;
};

export type UserRow = typeof users.$inferSelect;

export async function loadConsentAges(db: Database) {
  return db
    .select({ countryCode: consentAges.countryCode, age: consentAges.age })
    .from(consentAges);
}

export async function consentAgeOf(db: Database, country: string) {
  return consentAgeFor(country, await loadConsentAges(db));
}

// ---------------------------------------------------------------- Sign-in links

/** F12. Always answers the same way, whether the address has an account or not. */
export async function requestSignInLink(
  db: Database,
  mailer: Mailer,
  input: { email: string; locale: string; appUrl: string; now: Date },
): Promise<"sent" | "rate_limited"> {
  const email = normaliseEmail(input.email);
  const [recent] = await db
    .select({ n: count() })
    .from(magicLinks)
    .where(
      and(
        eq(magicLinks.email, email),
        gt(magicLinks.createdAt, new Date(input.now.getTime() - HOUR)),
      ),
    );
  if (!canRequestLink(recent?.n ?? 0)) return "rate_limited";

  const token = newToken();
  await db.insert(magicLinks).values({
    tokenHash: hashToken(token),
    email,
    createdAt: input.now,
    expiresAt: new Date(input.now.getTime() + LINK_TTL_MS),
  });
  const url = new URL(`/${input.locale}/account/link`, input.appUrl);
  url.hash = `token=${token}`;
  await mailer.send(signInMail(email, input.locale, url.toString()));
  return "sent";
}

async function findLink(db: Database, token: string) {
  const [link] = await db
    .select()
    .from(magicLinks)
    .where(eq(magicLinks.tokenHash, hashToken(token)));
  return link;
}

/** Without using the link: is it valid, and does its address have an account? */
export async function inspectSignInLink(
  db: Database,
  token: string,
  now: Date,
): Promise<{
  state: "valid" | "expired" | "used" | "unknown";
  known: boolean;
}> {
  const link = await findLink(db, token);
  if (!link) return { state: "unknown", known: false };
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, link.email));
  return { state: linkState(link, now), known: Boolean(user) };
}

export type LinkResult =
  | { ok: true; userId: string; created: boolean }
  | { ok: false; reason: "invalid" | "profile_required" };

/** Uses the link once. A new address needs the profile to create the account. */
export async function redeemSignInLink(
  db: Database,
  input: { token: string; profile: Profile | null; now: Date },
): Promise<LinkResult> {
  return db.transaction(async (tx) => {
    const [link] = await tx
      .select()
      .from(magicLinks)
      .where(eq(magicLinks.tokenHash, hashToken(input.token)))
      .for("update");
    if (!link || linkState(link, input.now) !== "valid")
      return { ok: false, reason: "invalid" };

    const [existing] = await tx
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, link.email));
    if (!existing && !input.profile)
      return { ok: false, reason: "profile_required" };

    await tx
      .update(magicLinks)
      .set({ usedAt: input.now })
      .where(eq(magicLinks.tokenHash, link.tokenHash));
    if (existing) return { ok: true, userId: existing.id, created: false };

    const user = await insertUser(
      tx,
      input.profile as Profile,
      link.email,
      input.now,
    );
    return { ok: true, userId: user.id, created: true };
  });
}

export async function insertUser(
  db: Pick<Database, "insert">,
  profile: Profile,
  email: string | null,
  now: Date,
): Promise<UserRow> {
  const [user] = await db
    .insert(users)
    .values({
      email,
      residenceCountry: profile.residenceCountry,
      ageBand: profile.ageBand,
      parentalConsent: needsParentalConsent(profile.ageBand)
        ? "pending"
        : "not_required",
      locale: profile.locale,
      lastActiveAt: now,
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  return user as UserRow;
}

// ---------------------------------------------------------------- Sessions

export async function createSession(
  db: Database,
  userId: string,
  now: Date,
): Promise<{ token: string; expiresAt: Date }> {
  const token = newToken();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);
  await db
    .insert(sessions)
    .values({ idHash: hashToken(token), userId, expiresAt, createdAt: now });
  return { token, expiresAt };
}

/** The signed-in learner; records activity at most once an hour (purge clock). */
export async function userForSession(
  db: Database,
  token: string,
  now: Date,
): Promise<UserRow | null> {
  const idHash = hashToken(token);
  const [row] = await db
    .select({ user: users, expiresAt: sessions.expiresAt })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.idHash, idHash));
  if (!row || row.expiresAt.getTime() <= now.getTime()) return null;

  if (now.getTime() - row.user.lastActiveAt.getTime() >= TOUCH_INTERVAL_MS) {
    await db
      .update(users)
      .set({ lastActiveAt: now, purgeNoticeAt: null, updatedAt: now })
      .where(eq(users.id, row.user.id));
    await db
      .update(sessions)
      .set({ expiresAt: new Date(now.getTime() + SESSION_TTL_MS) })
      .where(eq(sessions.idHash, idHash));
    return { ...row.user, lastActiveAt: now, purgeNoticeAt: null };
  }
  return row.user;
}

export async function deleteSession(db: Database, token: string) {
  await db.delete(sessions).where(eq(sessions.idHash, hashToken(token)));
}

// ---------------------------------------------------------------- Parental consent (F13)

export async function requestParentalConsent(
  db: Database,
  mailer: Mailer,
  input: {
    user: UserRow;
    parentEmail: string;
    locale: string;
    appUrl: string;
    now: Date;
  },
): Promise<"sent" | "rate_limited" | "not_needed"> {
  const { user, now } = input;
  if (user.parentalConsent !== "pending") return "not_needed";
  const [recent] = await db
    .select({ n: count() })
    .from(parentalConsents)
    .where(
      and(
        eq(parentalConsents.userId, user.id),
        gt(parentalConsents.createdAt, new Date(now.getTime() - DAY)),
      ),
    );
  if ((recent?.n ?? 0) >= MAX_CONSENT_REQUESTS_PER_DAY) return "rate_limited";

  const token = newToken();
  const parentEmail = normaliseEmail(input.parentEmail);
  await db.insert(parentalConsents).values({
    userId: user.id,
    parentEmail,
    tokenHash: hashToken(token),
    createdAt: now,
    expiresAt: new Date(now.getTime() + CONSENT_LINK_TTL_MS),
  });
  const { age } = await consentAgeOf(db, user.residenceCountry);
  const url = new URL(`/${input.locale}/parental-consent`, input.appUrl);
  url.hash = `token=${token}`;
  await mailer.send(
    parentalConsentMail(parentEmail, input.locale, {
      url: url.toString(),
      age,
      country: user.residenceCountry,
    }),
  );
  return "sent";
}

export type ConsentRequestView = {
  state: "valid" | "expired" | "decided" | "unknown";
  residenceCountry?: string;
  age?: number;
  requestedAt?: string;
};

/** What the parent sees before deciding: no data of the child beyond this. */
export async function inspectParentalConsent(
  db: Database,
  token: string,
  now: Date,
): Promise<ConsentRequestView> {
  const [row] = await db
    .select({ consent: parentalConsents, country: users.residenceCountry })
    .from(parentalConsents)
    .innerJoin(users, eq(users.id, parentalConsents.userId))
    .where(eq(parentalConsents.tokenHash, hashToken(token)));
  if (!row) return { state: "unknown" };
  if (row.consent.status !== "pending") return { state: "decided" };
  if (row.consent.expiresAt.getTime() <= now.getTime())
    return { state: "expired" };
  const { age } = await consentAgeOf(db, row.country);
  return {
    state: "valid",
    residenceCountry: row.country,
    age,
    requestedAt: row.consent.createdAt.toISOString(),
  };
}

/** Granting opens the account; refusing deletes it with all its data. */
export async function decideParentalConsent(
  db: Database,
  input: { token: string; decision: "grant" | "refuse"; now: Date },
): Promise<"granted" | "refused" | "invalid"> {
  return db.transaction(async (tx) => {
    const [consent] = await tx
      .select()
      .from(parentalConsents)
      .where(eq(parentalConsents.tokenHash, hashToken(input.token)))
      .for("update");
    if (
      !consent ||
      consent.status !== "pending" ||
      consent.expiresAt.getTime() <= input.now.getTime()
    )
      return "invalid";
    if (input.decision === "refuse") {
      await tx.delete(users).where(eq(users.id, consent.userId));
      return "refused";
    }
    await tx
      .update(parentalConsents)
      .set({ status: "granted", decidedAt: input.now })
      .where(eq(parentalConsents.id, consent.id));
    await tx
      .update(users)
      .set({ parentalConsent: "granted", updatedAt: input.now })
      .where(eq(users.id, consent.userId));
    return "granted";
  });
}

// ---------------------------------------------------------------- Account (F15)

export function canSync(user: UserRow): boolean {
  return user.parentalConsent !== "pending";
}

export async function accountSummary(db: Database, user: UserRow) {
  const [keys, consents, age] = await Promise.all([
    db
      .select({
        id: passkeys.id,
        createdAt: passkeys.createdAt,
        lastUsedAt: passkeys.lastUsedAt,
      })
      .from(passkeys)
      .where(eq(passkeys.userId, user.id))
      .orderBy(passkeys.createdAt),
    db
      .select({
        status: parentalConsents.status,
        createdAt: parentalConsents.createdAt,
      })
      .from(parentalConsents)
      .where(eq(parentalConsents.userId, user.id))
      .orderBy(parentalConsents.createdAt),
    consentAgeOf(db, user.residenceCountry),
  ]);
  return {
    email: user.email,
    residenceCountry: user.residenceCountry,
    ageBand: user.ageBand,
    parentalConsent: user.parentalConsent,
    consentAge: age.age,
    consentAgeSourced: age.sourced,
    createdAt: user.createdAt.toISOString(),
    passkeys: keys.map((k) => ({
      id: k.id,
      createdAt: k.createdAt.toISOString(),
      lastUsedAt: k.lastUsedAt?.toISOString() ?? null,
    })),
    consentRequestedAt: consents.at(-1)?.createdAt.toISOString() ?? null,
  };
}

export async function exportAccount(
  db: Database,
  user: UserRow,
  now: Date,
): Promise<AccountExport> {
  const [keys, consents, progress] = await Promise.all([
    db.select().from(passkeys).where(eq(passkeys.userId, user.id)),
    db
      .select()
      .from(parentalConsents)
      .where(eq(parentalConsents.userId, user.id)),
    db
      .select()
      .from(learnerProgress)
      .where(eq(learnerProgress.userId, user.id)),
  ]);
  return buildExport({
    user,
    passkeys: keys,
    consents,
    progress: progress.map((p) => ({
      countryCode: p.countryCode,
      snapshot: learnerSnapshotSchema.parse(p.snapshot),
      updatedAt: p.updatedAt,
    })),
    generatedAt: now,
  });
}

/** F15: immediate and complete. Every table referencing the user cascades. */
export async function deleteAccount(db: Database, userId: string) {
  await db.delete(users).where(eq(users.id, userId));
}

export async function deletePasskey(
  db: Database,
  userId: string,
  passkeyId: string,
): Promise<"deleted" | "last" | "unknown"> {
  return db.transaction(async (tx) => {
    const keys = await tx
      .select({ id: passkeys.id })
      .from(passkeys)
      .where(eq(passkeys.userId, userId));
    if (!keys.some((k) => k.id === passkeyId)) return "unknown";
    const [user] = await tx
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, userId));
    // Without e-mail, the last passkey is the only way back in.
    if (!user?.email && keys.length === 1) return "last";
    await tx.delete(passkeys).where(eq(passkeys.id, passkeyId));
    return "deleted";
  });
}

export async function savePrefs(
  db: Database,
  user: UserRow,
  prefs: SyncedPrefs,
): Promise<SyncedPrefs> {
  if (user.prefs && user.prefs.at >= prefs.at) return user.prefs;
  await db.update(users).set({ prefs }).where(eq(users.id, user.id));
  return prefs;
}

/** Expired sign-in links, sessions and ceremonies are useless: removed by the purge job. */
export async function deleteExpired(db: Database, now: Date) {
  await db.delete(magicLinks).where(lt(magicLinks.expiresAt, now));
  await db.delete(sessions).where(lt(sessions.expiresAt, now));
  await db
    .delete(webauthnChallenges)
    .where(lt(webauthnChallenges.expiresAt, now));
}
