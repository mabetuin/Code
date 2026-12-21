import { migrate } from "drizzle-orm/postgres-js/migrator";
import { getEnv } from "@/env";
import { connect } from "./client";

async function main() {
  const { db, close } = connect(getEnv().DATABASE_URL, 1);
  try {
    await migrate(db, { migrationsFolder: "drizzle" });
    console.info("Migrations appliquées.");
  } finally {
    await close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
