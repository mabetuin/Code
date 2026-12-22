import { randomBytes } from "node:crypto";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import type {
  AuthenticationResponseJSON,
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
  RegistrationResponseJSON,
} from "@simplewebauthn/server";
import { and, eq, gt } from "drizzle-orm";
import type { Database } from "@/db/client";
import { passkeys, users, webauthnChallenges } from "@/db/schema";
import { insertUser, type Profile, type UserRow } from "./accounts-repository";

/**
 * F12: passkeys (WebAuthn). The relying party is the site's own host name
 * (APP_URL). Discoverable credentials: signing in needs no address at all.
 */
const CEREMONY_MS = 5 * 60 * 1000;

export type RelyingParty = { name: string; id: string; origin: string };

export function relyingPartyFor(appUrl: string, name: string): RelyingParty {
  const url = new URL(appUrl);
  return { name, id: url.hostname, origin: url.origin };
}

const toBytes = (b64: string) => new Uint8Array(Buffer.from(b64, "base64url"));
const toB64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64url");

/** Options to create a passkey: for a new account (profile) or for `user`. */
export async function startRegistration(
  db: Database,
  rp: RelyingParty,
  input:
    { user: UserRow; profile?: never } | { user?: never; profile: Profile },
  now: Date,
): Promise<{
  challengeId: string;
  options: PublicKeyCredentialCreationOptionsJSON;
}> {
  const webauthnUserId = randomBytes(16);
  const existing = input.user
    ? await db
        .select({
          credentialId: passkeys.credentialId,
          transports: passkeys.transports,
        })
        .from(passkeys)
        .where(eq(passkeys.userId, input.user.id))
    : [];
  const label =
    input.user?.email ?? `${rp.name} ${now.toISOString().slice(0, 10)}`;
  const options = await generateRegistrationOptions({
    rpName: rp.name,
    rpID: rp.id,
    userName: label,
    userDisplayName: label,
    userID: webauthnUserId,
    attestationType: "none",
    excludeCredentials: existing.map((k) => ({
      id: k.credentialId,
      transports: k.transports,
    })),
    authenticatorSelection: {
      residentKey: "required",
      userVerification: "preferred",
    },
  });
  const [row] = await db
    .insert(webauthnChallenges)
    .values({
      challenge: options.challenge,
      purpose: "register",
      userId: input.user?.id ?? null,
      pending: input.profile
        ? { webauthnUserId: toB64(webauthnUserId), ...input.profile }
        : null,
      expiresAt: new Date(now.getTime() + CEREMONY_MS),
    })
    .returning({ id: webauthnChallenges.id });
  return { challengeId: (row as { id: string }).id, options };
}

async function takeChallenge(
  db: Database,
  id: string,
  purpose: "register" | "login",
  now: Date,
) {
  const [row] = await db
    .delete(webauthnChallenges)
    .where(
      and(
        eq(webauthnChallenges.id, id),
        eq(webauthnChallenges.purpose, purpose),
        gt(webauthnChallenges.expiresAt, now),
      ),
    )
    .returning();
  return row;
}

/** Verifies the new passkey; creates the account when it was started without one. */
export async function finishRegistration(
  db: Database,
  rp: RelyingParty,
  input: {
    challengeId: string;
    response: RegistrationResponseJSON;
    user: UserRow | null;
    now: Date;
  },
): Promise<{ ok: true; userId: string } | { ok: false }> {
  const challenge = await takeChallenge(
    db,
    input.challengeId,
    "register",
    input.now,
  );
  if (!challenge) return { ok: false };
  // Adding a key needs the same signed-in account; creating one needs a profile.
  if (challenge.userId && challenge.userId !== input.user?.id)
    return { ok: false };
  if (!challenge.userId && !challenge.pending) return { ok: false };

  let verified;
  try {
    verified = await verifyRegistrationResponse({
      response: input.response,
      expectedChallenge: challenge.challenge,
      expectedOrigin: rp.origin,
      expectedRPID: rp.id,
      requireUserVerification: false,
    });
  } catch {
    return { ok: false };
  }
  if (!verified.verified) return { ok: false };
  const { credential } = verified.registrationInfo;

  return db.transaction(async (tx) => {
    let userId = challenge.userId;
    if (!userId) {
      const pending = challenge.pending as NonNullable<
        typeof challenge.pending
      >;
      const user = await insertUser(
        tx,
        {
          residenceCountry: pending.residenceCountry,
          ageBand: pending.ageBand as Profile["ageBand"],
          locale: pending.locale,
        },
        null,
        input.now,
      );
      userId = user.id;
    }
    await tx.insert(passkeys).values({
      userId,
      credentialId: credential.id,
      publicKey: toB64(credential.publicKey),
      counter: credential.counter,
      transports: credential.transports ?? [],
      createdAt: input.now,
    });
    return { ok: true as const, userId };
  });
}

export async function startLogin(
  db: Database,
  rp: RelyingParty,
  now: Date,
): Promise<{
  challengeId: string;
  options: PublicKeyCredentialRequestOptionsJSON;
}> {
  const options = await generateAuthenticationOptions({
    rpID: rp.id,
    userVerification: "preferred",
  });
  const [row] = await db
    .insert(webauthnChallenges)
    .values({
      challenge: options.challenge,
      purpose: "login",
      expiresAt: new Date(now.getTime() + CEREMONY_MS),
    })
    .returning({ id: webauthnChallenges.id });
  return { challengeId: (row as { id: string }).id, options };
}

export async function finishLogin(
  db: Database,
  rp: RelyingParty,
  input: {
    challengeId: string;
    response: AuthenticationResponseJSON;
    now: Date;
  },
): Promise<{ ok: true; userId: string } | { ok: false }> {
  const challenge = await takeChallenge(
    db,
    input.challengeId,
    "login",
    input.now,
  );
  if (!challenge) return { ok: false };
  const [key] = await db
    .select()
    .from(passkeys)
    .innerJoin(users, eq(users.id, passkeys.userId))
    .where(eq(passkeys.credentialId, input.response.id));
  if (!key) return { ok: false };

  let verified;
  try {
    verified = await verifyAuthenticationResponse({
      response: input.response,
      expectedChallenge: challenge.challenge,
      expectedOrigin: rp.origin,
      expectedRPID: rp.id,
      credential: {
        id: key.passkeys.credentialId,
        publicKey: toBytes(key.passkeys.publicKey),
        counter: key.passkeys.counter,
        transports: key.passkeys.transports,
      },
      requireUserVerification: false,
    });
  } catch {
    return { ok: false };
  }
  if (!verified.verified) return { ok: false };
  await db
    .update(passkeys)
    .set({
      counter: verified.authenticationInfo.newCounter,
      lastUsedAt: input.now,
    })
    .where(eq(passkeys.id, key.passkeys.id));
  return { ok: true, userId: key.passkeys.userId };
}
