import { createHash, randomBytes } from "node:crypto";

/** 256 random bits, safe in a URL or a cookie. */
export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Only this hash is stored: a stolen database gives no usable link or session. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
