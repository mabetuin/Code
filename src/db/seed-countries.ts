import { sql } from "drizzle-orm";
import {
  OFFICIAL_LOCALES,
  PILOT_COUNTRIES,
} from "@/domains/regles/domain/countries";
import type { Database } from "./client";
import { countries } from "./schema";

/** Idempotent: inserts or refreshes the five pilot countries. */
export async function seedCountries(db: Database): Promise<number> {
  const rows = PILOT_COUNTRIES.map((code) => ({
    code,
    officialLocales: [...OFFICIAL_LOCALES[code]],
  }));
  await db
    .insert(countries)
    .values(rows)
    .onConflictDoUpdate({
      target: countries.code,
      set: {
        officialLocales: sql`excluded.official_locales`,
        updatedAt: sql`now()`,
      },
    });
  return rows.length;
}
