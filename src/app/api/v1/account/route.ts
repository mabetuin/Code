import { deleteAccountRequest } from "@/api/contract";
import { getDb } from "@/db/client";
import {
  accountSummary,
  deleteAccount,
} from "@/domains/comptes/infra/accounts-repository";
import {
  clearSessionCookie,
  currentUser,
  problem,
  readBody,
} from "@/domains/comptes/infra/http";

export async function GET() {
  const user = await currentUser();
  if (!user) return problem(401, "unauthenticated");
  return Response.json(await accountSummary(getDb(), user), {
    headers: { "Cache-Control": "no-store" },
  });
}

/** F15: no assistance, no delay. */
export async function DELETE(request: Request) {
  const body = await readBody(request, deleteAccountRequest);
  if ("response" in body) return body.response;
  const user = await currentUser();
  if (!user) return problem(401, "unauthenticated");
  await deleteAccount(getDb(), user.id);
  await clearSessionCookie();
  return new Response(null, { status: 204 });
}
