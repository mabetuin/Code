import { progressRequest } from "@/api/contract";
import { getDb } from "@/db/client";
import {
  canSync,
  savePrefs,
} from "@/domains/comptes/infra/accounts-repository";
import { currentUser, problem, readBody } from "@/domains/comptes/infra/http";
import { syncProgress } from "@/domains/comptes/infra/progress-repository";
import { isCountryCode } from "@/domains/regles/domain/countries";

export async function PUT(
  request: Request,
  ctx: RouteContext<"/api/v1/progress/[country]">,
) {
  const { country } = await ctx.params;
  if (!isCountryCode(country)) return problem(404, "unknown_country");
  const body = await readBody(request, progressRequest);
  if ("response" in body) return body.response;
  const user = await currentUser();
  if (!user) return problem(401, "unauthenticated");
  // Nothing is kept for a child until a parent has agreed (F13).
  if (!canSync(user)) return problem(403, "parental_consent_pending");
  const db = getDb();
  const snapshot = await syncProgress(db, {
    userId: user.id,
    countryCode: country,
    snapshot: body.data.snapshot,
    now: new Date(),
  });
  const prefs = body.data.prefs
    ? await savePrefs(db, user, body.data.prefs)
    : user.prefs;
  return Response.json(
    { snapshot, prefs: prefs ?? null },
    { headers: { "Cache-Control": "no-store" } },
  );
}
