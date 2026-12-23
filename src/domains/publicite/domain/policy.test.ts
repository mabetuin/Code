import { describe, expect, it } from "vitest";
import {
  BLOCKED_CATEGORIES,
  DEFAULT_SETTINGS,
  adDecision,
  adsMayRun,
  ageTreatmentFor,
  maxSlots,
  placementFor,
  settingsSchema,
  type AdSettings,
  type Placement,
} from "./policy";

const settings: AdSettings = {
  ...DEFAULT_SETTINGS,
  enabled: true,
  provider: "adsense",
  adsenseClient: "ca-pub-0000000000000000",
  cmp: "tcf",
  cmpScriptUrl: "https://cmp.example.test/cmp.js",
};

const place = (over: Partial<Placement> = {}): Placement => ({
  pageType: "travel",
  slot: 1,
  country: null,
  locale: null,
  adUnit: "1234567890",
  enabled: true,
  ...over,
});

const where = {
  pageType: "travel" as const,
  slot: 1,
  country: "fr",
  locale: "de",
};
const anonymous = { kind: "anonymous" as const };

describe("adsMayRun (opens the security headers to third parties)", () => {
  it("needs the switch, a provider and a consent platform", () => {
    expect(adsMayRun(settings)).toBe(true);
    expect(adsMayRun(DEFAULT_SETTINGS)).toBe(false);
    expect(adsMayRun({ ...settings, enabled: false })).toBe(false);
    expect(adsMayRun({ ...settings, provider: "none" })).toBe(false);
    expect(adsMayRun({ ...settings, adsenseClient: null })).toBe(false);
    expect(adsMayRun({ ...settings, cmp: "none" })).toBe(false);
    expect(adsMayRun({ ...settings, cmpScriptUrl: null })).toBe(false);
  });
});

describe("pages with and without advertising (specification §6)", () => {
  it("allows two slots on information pages, one on the home page", () => {
    expect(maxSlots("travel")).toBe(2);
    expect(maxSlots("signs")).toBe(2);
    expect(maxSlots("home")).toBe(1);
  });

  it("forbids advertising while learning and on account pages", () => {
    for (const page of [
      "lesson",
      "scene",
      "exam",
      "practice",
      "account",
      "parental_consent",
      "other",
    ] as const) {
      expect(maxSlots(page)).toBe(0);
    }
  });
});

describe("placements by page type, country and language (F37)", () => {
  it("uses the most specific placement", () => {
    const all = [
      place({ adUnit: "1111111111" }),
      place({ country: "fr", adUnit: "2222222222" }),
      place({ country: "fr", locale: "de", adUnit: "3333333333" }),
      place({ locale: "de", adUnit: "4444444444" }),
    ];
    expect(placementFor(all, where)?.adUnit).toBe("3333333333");
    expect(placementFor(all, { ...where, locale: "it" })?.adUnit).toBe(
      "2222222222",
    );
    expect(placementFor(all, { ...where, country: "es" })?.adUnit).toBe(
      "4444444444",
    );
    expect(
      placementFor(all, { ...where, country: "es", locale: "it" })?.adUnit,
    ).toBe("1111111111");
    expect(placementFor(all, { ...where, slot: 2 })).toBeNull();
  });

  it("lets a specific placement switch off a general one", () => {
    const all = [place(), place({ country: "fr", enabled: false })];
    expect(
      adDecision({ settings, placements: all, where, audience: anonymous }),
    ).toEqual({
      show: false,
      reason: "no_placement",
    });
  });
});

describe("decision for one slot", () => {
  const placements = [place()];

  it("shows a non-personalised ad with the restrictive age signal when the age is unknown (F38, F40)", () => {
    expect(
      adDecision({ settings, placements, where, audience: anonymous }),
    ).toEqual({
      show: true,
      client: "ca-pub-0000000000000000",
      adUnit: "1234567890",
      ageTreatment: 1,
      cmpScriptUrl: "https://cmp.example.test/cmp.js",
    });
    expect(
      adDecision({
        settings,
        placements,
        where,
        audience: { kind: "account", ageBand: "unknown" },
      }),
    ).toMatchObject({ show: true, ageTreatment: 1 });
    expect(
      adDecision({
        settings,
        placements,
        where,
        audience: { kind: "account", ageBand: "adult" },
      }),
    ).toMatchObject({ show: true, ageTreatment: 0 });
  });

  it("never shows an ad to a declared minor (F40)", () => {
    for (const ageBand of [
      "under_consent_age",
      "minor_over_consent_age",
    ] as const) {
      expect(
        adDecision({
          settings,
          placements,
          where,
          audience: { kind: "account", ageBand },
        }),
      ).toEqual({ show: false, reason: "minor" });
    }
  });

  it("is cut by the global switch, without deployment (F37)", () => {
    expect(
      adDecision({
        settings: { ...settings, enabled: false },
        placements,
        where,
        audience: anonymous,
      }),
    ).toEqual({ show: false, reason: "disabled" });
  });

  it("loads nothing without a provider, a client id or a consent platform", () => {
    expect(
      adDecision({
        settings: { ...settings, provider: "none" },
        placements,
        where,
        audience: anonymous,
      }),
    ).toEqual({ show: false, reason: "provider_none" });
    expect(
      adDecision({
        settings: { ...settings, adsenseClient: null },
        placements,
        where,
        audience: anonymous,
      }),
    ).toEqual({ show: false, reason: "provider_none" });
    expect(
      adDecision({
        settings: { ...settings, cmp: "none" },
        placements,
        where,
        audience: anonymous,
      }),
    ).toEqual({ show: false, reason: "no_cmp" });
    expect(
      adDecision({
        settings: { ...settings, cmpScriptUrl: null },
        placements,
        where,
        audience: anonymous,
      }),
    ).toEqual({ show: false, reason: "no_cmp" });
  });

  it("refuses forbidden pages and slots beyond the page's limit", () => {
    expect(
      adDecision({
        settings,
        placements: [place({ pageType: "exam" })],
        where: { ...where, pageType: "exam" },
        audience: anonymous,
      }),
    ).toEqual({ show: false, reason: "forbidden_page" });
    expect(
      adDecision({
        settings,
        placements: [place({ pageType: "home", slot: 2 })],
        where: { ...where, pageType: "home", slot: 2 },
        audience: anonymous,
      }),
    ).toEqual({ show: false, reason: "forbidden_page" });
  });

  it("needs a placement with an ad unit", () => {
    expect(
      adDecision({ settings, placements: [], where, audience: anonymous }),
    ).toEqual({
      show: false,
      reason: "no_placement",
    });
    expect(
      adDecision({
        settings,
        placements: [place({ adUnit: null })],
        where,
        audience: anonymous,
      }),
    ).toEqual({ show: false, reason: "no_placement" });
  });
});

describe("age signal", () => {
  it("follows the age band", () => {
    expect(ageTreatmentFor(anonymous)).toBe(1);
    expect(ageTreatmentFor({ kind: "account", ageBand: "adult" })).toBe(0);
    expect(
      ageTreatmentFor({ kind: "account", ageBand: "minor_over_consent_age" }),
    ).toBeNull();
  });
});

describe("settings", () => {
  it("start switched off, with the specification's blocked categories", () => {
    expect(DEFAULT_SETTINGS).toMatchObject({
      enabled: false,
      provider: "none",
      cmp: "none",
    });
    expect(DEFAULT_SETTINGS.blockedCategories).toEqual(
      BLOCKED_CATEGORIES.map((c) => c.code),
    );
  });

  it("accept only well-formed identifiers and https addresses", () => {
    expect(settingsSchema.safeParse(settings).success).toBe(true);
    expect(
      settingsSchema.safeParse({ ...settings, adsenseClient: "pub-123" })
        .success,
    ).toBe(false);
    expect(
      settingsSchema.safeParse({
        ...settings,
        cmpScriptUrl: "http://cmp.example/x.js",
      }).success,
    ).toBe(false);
    expect(
      settingsSchema.safeParse({ ...settings, blockedCategories: ["unknown"] })
        .success,
    ).toBe(false);
  });
});
