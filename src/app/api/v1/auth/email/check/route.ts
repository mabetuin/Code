import { linkCheckRequest } from "@/api/contract";
import { getDb } from "@/db/client";
import { inspectSignInLink } from "@/domains/comptes/infra/accounts-repository";
import { readBody } from "@/domains/comptes/infra/http";

export async function POST(request: Request) {
  const body = await readBody(request, linkCheckRequest);
  if ("response" in body) return body.response;
  return Response.json(
    await inspectSignInLink(getDb(), body.data.token, new Date()),
  );
}
