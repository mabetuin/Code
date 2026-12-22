import { consentDecideRequest } from "@/api/contract";
import { getDb } from "@/db/client";
import { decideParentalConsent } from "@/domains/comptes/infra/accounts-repository";
import { problem, readBody } from "@/domains/comptes/infra/http";

export async function POST(request: Request) {
  const body = await readBody(request, consentDecideRequest);
  if ("response" in body) return body.response;
  const result = await decideParentalConsent(getDb(), {
    ...body.data,
    now: new Date(),
  });
  if (result === "invalid") return problem(410, "invalid_link");
  return Response.json({ status: result });
}
