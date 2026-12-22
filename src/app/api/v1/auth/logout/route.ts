import { getDb } from "@/db/client";
import { deleteSession } from "@/domains/comptes/infra/accounts-repository";
import {
  clearSessionCookie,
  currentSessionToken,
  problem,
  sameOrigin,
} from "@/domains/comptes/infra/http";

export async function POST(request: Request) {
  if (!sameOrigin(request)) return problem(403, "origin");
  const token = await currentSessionToken();
  if (token) await deleteSession(getDb(), token);
  await clearSessionCookie();
  return new Response(null, { status: 204 });
}
