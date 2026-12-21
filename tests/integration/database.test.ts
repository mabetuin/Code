import { sql } from "drizzle-orm";
import { afterAll, describe, expect, inject, it } from "vitest";
import { connect } from "@/db/client";
import { countries, ruleVersions } from "@/db/schema";
import { seedContent } from "@/db/seed-content";
import { seedCountries } from "@/db/seed-countries";

const { db, close } = connect(inject("testDatabaseUrl"), 1);
afterAll(() => close());

describe("database", () => {
  it("answers a health query", async () => {
    const rows = await db.execute(sql`select 1 as ok`);
    expect(rows[0]).toEqual({ ok: 1 });
  });

  it("holds the five pilot countries", async () => {
    await seedCountries(db);
    const rows = await db.select().from(countries).orderBy(countries.code);
    expect(rows.map((r) => r.code)).toEqual(["de", "es", "fr", "it", "nl"]);
  });

  it("reloads the demonstration content without creating duplicates", async () => {
    const before = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(ruleVersions);
    const counts = await seedContent(db);
    const after = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(ruleVersions);
    expect(counts.newVersions).toBe(0);
    expect(after[0]?.n).toBe(before[0]?.n);
  });

  it("stores every rule as a draft with a source", async () => {
    const rows = await db.select().from(ruleVersions);
    expect(rows.length).toBeGreaterThan(30);
    for (const row of rows) {
      expect(row.status).toBe("draft");
      expect(row.sourceUrl).toMatch(/^https:\/\//);
      expect(row.sourceRef.length).toBeGreaterThan(5);
    }
  });
});
