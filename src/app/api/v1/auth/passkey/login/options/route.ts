import { getDb } from "@/db/client";
import {
  problem,
  relyingParty,
  sameOrigin,
} from "@/domains/comptes/infra/http";
import { startLogin } from "@/domains/comptes/infra/passkeys";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return problem(403, "origin");
  return Response.json(await startLogin(getDb(), relyingParty(), new Date()));
}
