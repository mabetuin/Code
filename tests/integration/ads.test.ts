import { afterAll, describe, expect, inject, it } from "vitest";
import { connect } from "@/db/client";
import { adPlacements, adReports, adSettings, users } from "@/db/schema";
import { DEFAULT_SETTINGS } from "@/domains/publicite/domain/policy";
import {
  audienceOf,
  deletePlacement,
  listAdReports,
  listPlacements,
  loadSettings,
  savePlacement,
  saveSettings,
  slotDecisions,
  submitAdReport,
} from "@/domains/publicite/infra/ads-repository";

const { db, close } = connect(inject("testDatabaseUrl"), 1);
afterAll(async () => {
  await db.delete(adReports);
  await db.delete(adPlacements);
  await db.delete(adSettings);
  await close();
});

const anonymous = audienceOf(null);
const travel = { pageType: "travel" as const, country: "fr", locale: "de" };

async function admin(): Promise<string> {
  const [row] = await db
    .insert(users)
    .values({
      email: `ads-admin-${Date.now()}@ads.test`,
      residenceCountry: "fr",
      ageBand: "adult",
      parentalConsent: "not_required",
      locale: "fr",
    })
    .returning({ id: users.id });
  return (row as { id: string }).id;
}

describe("advertising settings and placements (F37)", () => {
  it("are off by default: no slot is decided at all", async () => {
    expect(await loadSettings(db)).toEqual(DEFAULT_SETTINGS);
    expect(await slotDecisions(db, { ...travel, audience: anonymous })).toEqual(
      [],
    );
    expect(
      await slotDecisions(db, {
        ...travel,
        pageType: "exam",
        audience: anonymous,
      }),
    ).toEqual([]);
  });

  it("show an ad only where a placement is enabled, and switch off at once", async () => {
    const by = await admin();
    await saveSettings(
      db,
      {
        ...DEFAULT_SETTINGS,
        enabled: true,
        provider: "adsense",
        adsenseClient: "ca-pub-0000000000000000",
        cmp: "tcf",
        cmpScriptUrl: "https://cmp.example.test/cmp.js",
      },
      by,
    );
    await savePlacement(db, {
      pageType: "travel",
      slot: 1,
      country: null,
      locale: null,
      adUnit: "1234567890",
      enabled: true,
    });
    const decisions = await slotDecisions(db, {
      ...travel,
      audience: anonymous,
    });
    expect(decisions).toEqual([
      {
        show: true,
        client: "ca-pub-0000000000000000",
        adUnit: "1234567890",
        ageTreatment: 1,
        cmpScriptUrl: "https://cmp.example.test/cmp.js",
      },
      { show: false, reason: "no_placement" },
    ]);
    expect(
      await slotDecisions(db, {
        ...travel,
        audience: audienceOf({ ageBand: "minor_over_consent_age" }),
      }),
    ).toEqual([
      { show: false, reason: "minor" },
      { show: false, reason: "minor" },
    ]);

    // A narrower placement replaces the general one, saved twice = updated.
    await savePlacement(db, {
      pageType: "travel",
      slot: 1,
      country: "fr",
      locale: null,
      adUnit: null,
      enabled: false,
    });
    await savePlacement(db, {
      pageType: "travel",
      slot: 1,
      country: "fr",
      locale: null,
      adUnit: "2222222222",
      enabled: false,
    });
    expect(await listPlacements(db)).toHaveLength(2);
    expect(
      (await slotDecisions(db, { ...travel, audience: anonymous }))[0],
    ).toEqual({
      show: false,
      reason: "no_placement",
    });
    const narrow = (await listPlacements(db)).find((p) => p.country === "fr");
    await deletePlacement(db, narrow?.id ?? "");
    expect(
      (await slotDecisions(db, { ...travel, audience: anonymous }))[0],
    ).toMatchObject({ show: true });

    const settings = await loadSettings(db);
    await saveSettings(db, { ...settings, enabled: false }, by);
    expect(await slotDecisions(db, { ...travel, audience: anonymous })).toEqual(
      [],
    );
  });
});

describe("ad reports (F41)", () => {
  it("are kept without the sender's address and limited per source", async () => {
    const report = {
      pagePath: "/de/fr/travel",
      slot: 1,
      reason: "blocked_category" as const,
      message: "",
    };
    for (let i = 0; i < 5; i++) {
      expect(
        await submitAdReport(db, { ...report, address: "192.0.2.10" }),
      ).toEqual({ ok: true });
    }
    expect(
      await submitAdReport(db, { ...report, address: "192.0.2.10" }),
    ).toEqual({
      ok: false,
      reason: "too_many",
    });
    const listed = await listAdReports(db);
    expect(listed).toHaveLength(5);
    expect(listed[0]).toMatchObject({
      pagePath: "/de/fr/travel",
      reason: "blocked_category",
      message: null,
    });
    const stored = await db.select().from(adReports);
    expect(stored.some((r) => JSON.stringify(r).includes("192.0.2.10"))).toBe(
      false,
    );
  });
});
