import { emailRequest } from "@/api/contract";
import { getDb } from "@/db/client";
import { requestSignInLink } from "@/domains/comptes/infra/accounts-repository";
import { problem, readBody } from "@/domains/comptes/infra/http";
import { getMailer } from "@/domains/comptes/infra/mailer";
import { getEnv } from "@/env";

export async function POST(request: Request) {
  const body = await readBody(request, emailRequest);
  if ("response" in body) return body.response;
  const result = await requestSignInLink(getDb(), getMailer(), {
    ...body.data,
    appUrl: getEnv().APP_URL,
    now: new Date(),
  });
  if (result === "rate_limited") return problem(429, "rate_limited");
  return new Response(null, { status: 202 });
}
