import { getDb } from "@/db/client";
import { exportAccount } from "@/domains/comptes/infra/accounts-repository";
import { currentUser, problem } from "@/domains/comptes/infra/http";

/** F15: the learner's data, as a JSON file. */
export async function GET() {
  const user = await currentUser();
  if (!user) return problem(401, "unauthenticated");
  const now = new Date();
  const doc = await exportAccount(getDb(), user, now);
  const day = now.toISOString().slice(0, 10);
  return new Response(JSON.stringify(doc, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="code-route-export-${day}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
