import { consentCheckRequest } from "@/api/contract";
import { getDb } from "@/db/client";
import { inspectParentalConsent } from "@/domains/comptes/infra/accounts-repository";
import { readBody } from "@/domains/comptes/infra/http";

export async function POST(request: Request) {
  const body = await readBody(request, consentCheckRequest);
  if ("response" in body) return body.response;
  return Response.json(
    await inspectParentalConsent(getDb(), body.data.token, new Date()),
  );
}
