import { reportRequest } from "@/api/contract";
import { getDb } from "@/db/client";
import { problem, readBody } from "@/domains/comptes/infra/http";
import { submitReport } from "@/domains/editorial/infra/reports-repository";

/**
 * The client address is the last entry of X-Forwarded-For: Caddy replaces
 * the header sent by the visitor with the address it sees (it trusts no
 * upstream proxy), so this entry cannot be forged.
 */
function clientAddress(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  return forwarded?.split(",").pop()?.trim() || "unknown";
}

export async function POST(request: Request) {
  const body = await readBody(request, reportRequest);
  if ("response" in body) return body.response;
  const result = await submitReport(getDb(), {
    ...body.data,
    address: clientAddress(request),
  });
  if (!result.ok) return problem(429, result.reason);
  return Response.json(
    { token: result.token },
    { status: 201, headers: { "Cache-Control": "no-store" } },
  );
}
