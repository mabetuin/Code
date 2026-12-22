"use client";

import {
  browserSupportsWebAuthn,
  startAuthentication,
  startRegistration,
} from "@simplewebauthn/browser";
import type {
  PublicKeyCredentialCreationOptionsJSON,
  PublicKeyCredentialRequestOptionsJSON,
} from "@simplewebauthn/browser";
import { ceremonyResponse, signedInResponse } from "@/api/contract";
import { markSignedIn, syncEverything } from "./sync";

export type Outcome<T = undefined> =
  { ok: true; value: T } | { ok: false; error: string };

export async function send(
  path: string,
  method: "POST" | "DELETE" | "PUT",
  body?: unknown,
): Promise<Response | null> {
  try {
    return await fetch(path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    return null; // offline
  }
}

export async function errorOf(response: Response | null): Promise<string> {
  if (!response) return "offline";
  try {
    const data = (await response.json()) as { error?: unknown };
    return typeof data.error === "string" ? data.error : "server";
  } catch {
    return "server";
  }
}

/** After any successful sign-in: remember it here and push this browser's progress. */
export async function afterSignIn(response: Response) {
  const data = signedInResponse.parse(await response.json());
  markSignedIn(true);
  if (data.parentalConsent !== "pending") await syncEverything();
  return data;
}

export const passkeysSupported = () =>
  typeof window !== "undefined" && browserSupportsWebAuthn();

/** Creates a passkey: for a new account (profile) or for the signed-in one. */
export async function createPasskey(body: unknown): Promise<Outcome<Response>> {
  const optionsResponse = await send(
    "/api/v1/auth/passkey/register/options",
    "POST",
    body,
  );
  if (!optionsResponse?.ok)
    return { ok: false, error: await errorOf(optionsResponse) };
  const { challengeId, options } = ceremonyResponse.parse(
    await optionsResponse.json(),
  );
  let credential;
  try {
    credential = await startRegistration({
      optionsJSON: options as unknown as PublicKeyCredentialCreationOptionsJSON,
    });
  } catch {
    return { ok: false, error: "passkey_cancelled" };
  }
  const verify = await send("/api/v1/auth/passkey/register/verify", "POST", {
    challengeId,
    response: credential,
  });
  if (!verify?.ok) return { ok: false, error: await errorOf(verify) };
  return { ok: true, value: verify };
}

export async function signInWithPasskey(): Promise<Outcome<Response>> {
  const optionsResponse = await send(
    "/api/v1/auth/passkey/login/options",
    "POST",
  );
  if (!optionsResponse?.ok)
    return { ok: false, error: await errorOf(optionsResponse) };
  const { challengeId, options } = ceremonyResponse.parse(
    await optionsResponse.json(),
  );
  let credential;
  try {
    credential = await startAuthentication({
      optionsJSON: options as unknown as PublicKeyCredentialRequestOptionsJSON,
    });
  } catch {
    return { ok: false, error: "passkey_cancelled" };
  }
  const verify = await send("/api/v1/auth/passkey/login/verify", "POST", {
    challengeId,
    response: credential,
  });
  if (!verify?.ok) return { ok: false, error: await errorOf(verify) };
  return { ok: true, value: verify };
}
