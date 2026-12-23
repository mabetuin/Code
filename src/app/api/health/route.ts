import { sql } from "drizzle-orm";
import { getDb } from "@/db/client";
import { getEnv } from "@/env";

export const dynamic = "force-dynamic";

/**
 * Used by Docker, the deployment script (it checks the version it has just
 * started) and the external supervision. Never cached, never rate-limited.
 */
export async function GET() {
  const version = getEnv().APP_VERSION;
  const headers = { "Cache-Control": "no-store" };
  try {
    await getDb().execute(sql`select 1`);
    return Response.json(
      { status: "ok", database: "ok", version },
      { headers },
    );
  } catch {
    return Response.json(
      { status: "error", database: "unreachable", version },
      { status: 503, headers },
    );
  }
}
