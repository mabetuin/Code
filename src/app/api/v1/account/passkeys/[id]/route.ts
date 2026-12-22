import { z } from "zod";
import { getDb } from "@/db/client";
import { deletePasskey } from "@/domains/comptes/infra/accounts-repository";
import { currentUser, problem, sameOrigin } from "@/domains/comptes/infra/http";

export async function DELETE(
  request: Request,
  ctx: RouteContext<"/api/v1/account/passkeys/[id]">,
) {
  if (!sameOrigin(request)) return problem(403, "origin");
  const user = await currentUser();
  if (!user) return problem(401, "unauthenticated");
  const id = z.uuid().safeParse((await ctx.params).id);
  if (!id.success) return problem(404, "unknown");
  const result = await deletePasskey(getDb(), user.id, id.data);
  if (result === "unknown") return problem(404, "unknown");
  if (result === "last") return problem(409, "last_sign_in_method");
  return new Response(null, { status: 204 });
}
