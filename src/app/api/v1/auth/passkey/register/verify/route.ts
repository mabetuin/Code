import type { RegistrationResponseJSON } from "@simplewebauthn/server";
import { ceremonyVerifyRequest } from "@/api/contract";
import { getDb } from "@/db/client";
import {
  currentUser,
  problem,
  readBody,
  relyingParty,
  signedIn,
} from "@/domains/comptes/infra/http";
import { finishRegistration } from "@/domains/comptes/infra/passkeys";

export async function POST(request: Request) {
  const body = await readBody(request, ceremonyVerifyRequest);
  if ("response" in body) return body.response;
  const user = await currentUser();
  const result = await finishRegistration(getDb(), relyingParty(), {
    challengeId: body.data.challengeId,
    response: body.data.response as unknown as RegistrationResponseJSON,
    user,
    now: new Date(),
  });
  if (!result.ok) return problem(400, "passkey_refused");
  if (user) return new Response(null, { status: 204 });
  return signedIn(result.userId, true);
}
