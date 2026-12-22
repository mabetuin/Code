import { getEnv } from "@/env";
import { connect } from "./client";
import { seedContent } from "./seed-content";
import { seedCountries } from "./seed-countries";
import { seedDemoStaff } from "./seed-staff";

async function main() {
  const { db, close } = connect(getEnv().DATABASE_URL, 1);
  try {
    const countries = await seedCountries(db);
    const c = await seedContent(db);
    if (getEnv().APP_ENV === "development") {
      const staff = await seedDemoStaff(db);
      console.info(
        `${staff} comptes de démonstration du back-office (adresses en .test, liens dans Mailpit).`,
      );
    }
    console.info(
      `Données de démonstration chargées : ${countries} pays, ${c.definitions} définitions de règles, ` +
        `${c.rules} règles, ${c.contents} contenus, ${c.signs} panneaux, ${c.questions} questions, ` +
        `${c.examFormats} formats d'examen, ${c.scenes} scènes, ${c.consentAges} âges d'accord parental, ${c.newVersions} nouvelles versions de texte. ` +
        "Tout est au statut brouillon.",
    );
  } finally {
    await close();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
