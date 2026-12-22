import { registerOptionsRequest } from "@/api/contract";
import { getDb } from "@/db/client";
import {
  currentUser,
  problem,
  readBody,
  relyingParty,
} from "@/domains/comptes/infra/http";
import { startRegistration } from "@/domains/comptes/infra/passkeys";

export async function POST(request: Request) {
  const body = await readBody(request, registerOptionsRequest);
  if ("response" in body) return body.response;
  const { profile, locale } = body.data;
  const user = await currentUser();
  const now = new Date();
  if (profile)
    return Response.json(
      await startRegistration(
        getDb(),
        relyingParty(),
        { profile: { ...profile, locale } },
        now,
      ),
    );
  if (!user) return problem(401, "unauthenticated");
  return Response.json(
    await startRegistration(getDb(), relyingParty(), { user }, now),
  );
}
