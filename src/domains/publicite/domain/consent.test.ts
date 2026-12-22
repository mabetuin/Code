import { describe, expect, it } from "vitest";
import { GOOGLE_VENDOR_ID, consentFromTcData } from "./consent";
import { adReportInputSchema } from "./reports";

const tc = (over: Record<string, unknown> = {}) => ({
  eventStatus: "useractioncomplete",
  gdprApplies: true,
  purpose: { consents: { "1": true } },
  vendor: { consents: { [String(GOOGLE_VENDOR_ID)]: true } },
  ...over,
});

describe("consent signal of the platform (IAB TCF v2.2, F39)", () => {
  it("is unknown until the visitor has chosen", () => {
    expect(consentFromTcData(undefined)).toBe("unknown");
    expect(consentFromTcData(tc({ eventStatus: "cmpuishown" }))).toBe(
      "unknown",
    );
  });

  it("grants only with storage consent and consent for Google", () => {
    expect(consentFromTcData(tc())).toBe("granted");
    expect(consentFromTcData(tc({ eventStatus: "tcloaded" }))).toBe("granted");
    expect(
      consentFromTcData(tc({ purpose: { consents: { "1": false } } })),
    ).toBe("denied");
    expect(consentFromTcData(tc({ vendor: { consents: {} } }))).toBe("denied");
  });

  it("treats anything malformed as a refusal", () => {
    expect(consentFromTcData({ eventStatus: "useractioncomplete" })).toBe(
      "denied",
    );
    expect(consentFromTcData("yes")).toBe("unknown");
  });
});

describe("reporting an ad (F41)", () => {
  const ok = {
    pagePath: "/de/fr/travel",
    slot: 1,
    reason: "blocked_category",
    message: "",
  };

  it("accepts a slot of a page of the site and a reason", () => {
    expect(adReportInputSchema.safeParse(ok).success).toBe(true);
    expect(adReportInputSchema.safeParse({ ...ok, slot: 3 }).success).toBe(
      false,
    );
    expect(
      adReportInputSchema.safeParse({ ...ok, reason: "boring" }).success,
    ).toBe(false);
    expect(
      adReportInputSchema.safeParse({ ...ok, pagePath: "https://x.example" })
        .success,
    ).toBe(false);
    expect(
      adReportInputSchema.safeParse({ ...ok, message: "x".repeat(1001) })
        .success,
    ).toBe(false);
  });
});
