import { getDb } from "@/db/client";
import { problem } from "@/domains/comptes/infra/http";
import { reportByToken } from "@/domains/editorial/infra/reports-repository";

export async function GET(
  _request: Request,
  ctx: RouteContext<"/api/v1/reports/[token]">,
) {
  const { token } = await ctx.params;
  if (!/^[\w-]{20,100}$/.test(token)) return problem(404, "unknown");
  const report = await reportByToken(getDb(), token);
  if (!report) return problem(404, "unknown");
  return Response.json(
    {
      ...report,
      answeredAt: report.answeredAt?.toISOString() ?? null,
      createdAt: report.createdAt.toISOString(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
