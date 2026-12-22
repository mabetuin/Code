import type { NextRequest } from "next/server";
import { localeSchema } from "@/api/contract";
import { getDb } from "@/db/client";
import { problem } from "@/domains/comptes/infra/http";
import { isCountryCode } from "@/domains/regles/domain/countries";
import { getEnv } from "@/env";
import { buildModuleManifest } from "@/offline/module-manifest";

export async function GET(
  request: NextRequest,
  ctx: RouteContext<"/api/v1/modules/[country]">,
) {
  const { country } = await ctx.params;
  const locale = localeSchema.safeParse(
    request.nextUrl.searchParams.get("locale"),
  );
  if (!isCountryCode(country) || !locale.success)
    return problem(400, "invalid_module");
  return Response.json(
    await buildModuleManifest(getDb(), country, locale.data, getEnv().APP_ENV),
    { headers: { "Cache-Control": "no-store" } },
  );
}
