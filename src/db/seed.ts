import { getEnv } from "@/env";
import { connect } from "./client";
import { seedCountries } from "./seed-countries";

async function main() {
  const { db, close } = connect(getEnv().DATABASE_URL, 1);
  try {
    const count = await seedCountries(db);
    console.info(`Données de démonstration chargées : ${count} pays.`);
  } finally {
    await close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
