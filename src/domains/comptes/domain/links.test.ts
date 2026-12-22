import { describe, expect, it } from "vitest";
import {
  LINK_TTL_MS,
  MAX_LINKS_PER_HOUR,
  canRequestLink,
  linkState,
  normaliseEmail,
} from "./links";

const now = new Date("2026-12-22T10:00:00Z");

describe("linkState", () => {
  it("accepts an unused link before it expires", () => {
    const expiresAt = new Date(now.getTime() + 1);
    expect(linkState({ expiresAt, usedAt: null }, now)).toBe("valid");
  });

  it("refuses a link at its expiry time", () => {
    expect(linkState({ expiresAt: now, usedAt: null }, now)).toBe("expired");
  });

  it("refuses a link already used, even before expiry", () => {
    const expiresAt = new Date(now.getTime() + LINK_TTL_MS);
    expect(linkState({ expiresAt, usedAt: now }, now)).toBe("used");
  });

  it("lasts 15 minutes", () => {
    expect(LINK_TTL_MS).toBe(15 * 60 * 1000);
  });
});

describe("canRequestLink", () => {
  it("allows five links per address and per hour", () => {
    expect(canRequestLink(MAX_LINKS_PER_HOUR - 1)).toBe(true);
    expect(canRequestLink(MAX_LINKS_PER_HOUR)).toBe(false);
  });
});

describe("normaliseEmail", () => {
  it("trims and lower-cases", () => {
    expect(normaliseEmail("  Ana@Example.TEST ")).toBe("ana@example.test");
  });
});
