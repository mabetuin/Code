import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import type { z } from "zod";
import { getDb } from "@/db/client";
import { users } from "@/db/schema";
import { getEnv } from "@/env";
import { SESSION_TTL_MS } from "../domain/links";
import {
  createSession,
  userForSession,
  type UserRow,
} from "./accounts-repository";
import { relyingPartyFor } from "./passkeys";

/**
 * Session cookie: HttpOnly, SameSite=Lax, and `__Host-` with Secure over
 * HTTPS. Every request that changes something must come from the site itself
 * (Origin checked), which closes cross-site request forgery.
 */
export function sessionCookieName(): string {
  return new URL(getEnv().APP_URL).protocol === "https:"
    ? "__Host-session"
    : "session";
}

export async function currentUser(): Promise<UserRow | null> {
  const token = (await cookies()).get(sessionCookieName())?.value;
  if (!token) return null;
  return userForSession(getDb(), token, new Date());
}

export async function currentSessionToken(): Promise<string | undefined> {
  return (await cookies()).get(sessionCookieName())?.value;
}

export async function setSessionCookie(token: string, expiresAt: Date) {
  const secure = new URL(getEnv().APP_URL).protocol === "https:";
  (await cookies()).set(sessionCookieName(), token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    expires: expiresAt,
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export async function clearSessionCookie() {
  (await cookies()).delete(sessionCookieName());
}

/** Opens a session for `userId` and answers like every sign-in route. */
export async function signedIn(userId: string, created: boolean) {
  const db = getDb();
  const now = new Date();
  const { token, expiresAt } = await createSession(db, userId, now);
  await setSessionCookie(token, expiresAt);
  const [user] = await db
    .select({ parentalConsent: users.parentalConsent })
    .from(users)
    .where(eq(users.id, userId));
  return Response.json({
    status: "signed_in",
    created,
    parentalConsent: user?.parentalConsent ?? "not_required",
  });
}

export function relyingParty() {
  return relyingPartyFor(getEnv().APP_URL, "Code de la route en Europe");
}

export function problem(status: number, code: string): Response {
  return Response.json({ error: code }, { status });
}

export function sameOrigin(request: Request): boolean {
  return request.headers.get("origin") === new URL(getEnv().APP_URL).origin;
}

const MAX_BODY_BYTES = 512 * 1024;

/** Reads and validates a JSON body, or answers 400/403/413 itself. */
export async function readBody<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<{ data: T } | { response: Response }> {
  if (!sameOrigin(request)) return { response: problem(403, "origin") };
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES)
    return { response: problem(413, "too_large") };
  let raw: unknown;
  try {
    raw = text === "" ? {} : JSON.parse(text);
  } catch {
    return { response: problem(400, "invalid_json") };
  }
  const result = schema.safeParse(raw);
  if (!result.success) return { response: problem(400, "invalid_body") };
  return { data: result.data };
}
