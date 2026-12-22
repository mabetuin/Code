import { linkVerifyRequest } from "@/api/contract";
import { getDb } from "@/db/client";
import { redeemSignInLink } from "@/domains/comptes/infra/accounts-repository";
import { problem, readBody, signedIn } from "@/domains/comptes/infra/http";

export async function POST(request: Request) {
  const body = await readBody(request, linkVerifyRequest);
  if ("response" in body) return body.response;
  const { token, profile, locale } = body.data;
  const result = await redeemSignInLink(getDb(), {
    token,
    profile: profile ? { ...profile, locale } : null,
    now: new Date(),
  });
  if (!result.ok)
    return result.reason === "profile_required"
      ? problem(400, "profile_required")
      : problem(410, "invalid_link");
  return signedIn(result.userId, result.created);
}
