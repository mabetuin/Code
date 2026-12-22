import { describe, expect, it } from "vitest";
import { EXPORT_FORMAT, buildExport } from "./export";
import { emptySnapshot } from "./sync";

const user = {
  id: "u1",
  email: "ana@example.test",
  residenceCountry: "fr",
  ageBand: "adult" as const,
  parentalConsent: "not_required" as const,
  locale: "fr",
  createdAt: new Date("2026-12-01T10:00:00Z"),
  lastActiveAt: new Date("2026-12-20T10:00:00Z"),
  purgeNoticeAt: null,
  prefs: null,
};

describe("buildExport", () => {
  it("contains every personal datum, readable, without secrets", () => {
    const doc = buildExport({
      user,
      passkeys: [
        {
          credentialId: "AAAAcred",
          createdAt: new Date("2026-12-02T10:00:00Z"),
          lastUsedAt: null,
          transports: ["internal"],
        },
      ],
      consents: [],
      progress: [
        {
          countryCode: "fr",
          snapshot: emptySnapshot(),
          updatedAt: new Date("2026-12-20T10:00:00Z"),
        },
      ],
      generatedAt: new Date("2026-12-22T10:00:00Z"),
    });
    expect(doc.format).toBe(EXPORT_FORMAT);
    expect(doc.account.email).toBe("ana@example.test");
    expect(doc.account.createdAt).toBe("2026-12-01T10:00:00.000Z");
    expect(doc.passkeys[0]?.credentialId).toBe("AAAAcred");
    expect(doc.progress.fr).toEqual(emptySnapshot());
    const text = JSON.stringify(doc);
    expect(text).not.toMatch(/publicKey|tokenHash|idHash|challenge/);
  });
});
