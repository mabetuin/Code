import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { connect } from "@/db/client";
import { countries } from "@/db/schema";
import { seedCountries } from "@/db/seed-countries";
import { getEnv } from "@/env";

const { db, close } = connect(getEnv().DATABASE_URL, 1);

beforeAll(async () => {
  await migrate(db, { migrationsFolder: "drizzle" });
});

afterAll(async () => {
  await close();
});

describe("database", () => {
  it("answers a health query", async () => {
    const rows = await db.execute(sql`select 1 as ok`);
    expect(rows[0]).toEqual({ ok: 1 });
  });

  it("seeds the five pilot countries, idempotently", async () => {
    await seedCountries(db);
    await seedCountries(db);
    const rows = await db.select().from(countries).orderBy(countries.code);
    expect(rows.map((r) => r.code)).toEqual(["de", "es", "fr", "it", "nl"]);
    expect(rows.find((r) => r.code === "de")?.officialLocales).toEqual(["de"]);
  });
});
