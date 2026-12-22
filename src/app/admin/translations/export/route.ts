import type { NextRequest } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { SCOPES } from "@/domains/editorial/domain/roles";
import { currentStaff } from "@/domains/editorial/infra/staff-session";
import { exportXliff } from "@/domains/editorial/infra/xliff-repository";
import { routing } from "@/i18n/routing";

const query = z.object({
  scope: z.enum(SCOPES),
  srcLang: z.enum(routing.locales),
  trgLang: z.enum(routing.locales),
});

/** Downloads the texts of a scope in XLIFF 2.0, for staff only. */
export async function GET(request: NextRequest) {
  const session = await currentStaff();
  if (session.state !== "staff")
    return new Response("Connexion requise", { status: 401 });
  const parsed = query.safeParse(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  if (!parsed.success || parsed.data.srcLang === parsed.data.trgLang) {
    return new Response("Paramètres invalides", { status: 400 });
  }
  const { scope, srcLang, trgLang } = parsed.data;
  const { xml } = await exportXliff(getDb(), parsed.data);
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xliff+xml; charset=utf-8",
      "Content-Disposition": `attachment; filename="code-route-${scope}-${srcLang}-${trgLang}.xlf"`,
      "Cache-Control": "no-store",
    },
  });
}
