import { consentRequest } from "@/api/contract";
import { getDb } from "@/db/client";
import { requestParentalConsent } from "@/domains/comptes/infra/accounts-repository";
import { currentUser, problem, readBody } from "@/domains/comptes/infra/http";
import { getMailer } from "@/domains/comptes/infra/mailer";
import { getEnv } from "@/env";

export async function POST(request: Request) {
  const body = await readBody(request, consentRequest);
  if ("response" in body) return body.response;
  const user = await currentUser();
  if (!user) return problem(401, "unauthenticated");
  const result = await requestParentalConsent(getDb(), getMailer(), {
    user,
    ...body.data,
    appUrl: getEnv().APP_URL,
    now: new Date(),
  });
  if (result === "not_needed") return problem(409, "not_needed");
  if (result === "rate_limited") return problem(429, "rate_limited");
  return new Response(null, { status: 202 });
}
