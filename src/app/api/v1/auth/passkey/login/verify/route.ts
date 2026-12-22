import type { AuthenticationResponseJSON } from "@simplewebauthn/server";
import { ceremonyVerifyRequest } from "@/api/contract";
import { getDb } from "@/db/client";
import {
  problem,
  readBody,
  relyingParty,
  signedIn,
} from "@/domains/comptes/infra/http";
import { finishLogin } from "@/domains/comptes/infra/passkeys";

export async function POST(request: Request) {
  const body = await readBody(request, ceremonyVerifyRequest);
  if ("response" in body) return body.response;
  const result = await finishLogin(getDb(), relyingParty(), {
    challengeId: body.data.challengeId,
    response: body.data.response as unknown as AuthenticationResponseJSON,
    now: new Date(),
  });
  if (!result.ok) return problem(400, "passkey_refused");
  return signedIn(result.userId, false);
}
