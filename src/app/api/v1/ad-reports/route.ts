import { adReportRequest } from "@/api/contract";
import { getDb } from "@/db/client";
import { problem, readBody } from "@/domains/comptes/infra/http";
import { submitAdReport } from "@/domains/publicite/infra/ads-repository";

/** Last X-Forwarded-For entry, set by Caddy (see /api/v1/reports). */
function clientAddress(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",").pop()?.trim() || "unknown";
}

export async function POST(request: Request) {
  const body = await readBody(request, adReportRequest);
  if ("response" in body) return body.response;
  const result = await submitAdReport(getDb(), {
    ...body.data,
    address: clientAddress(request),
  });
  if (!result.ok) return problem(429, result.reason);
  return new Response(null, { status: 201 });
}
