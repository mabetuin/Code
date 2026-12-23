import { describe, expect, it } from "vitest";
import { buildCsp, directivesOf, thirdPartyAllowed } from "./csp";

describe("thirdPartyAllowed", () => {
  it("follows the advertising settings on public pages", () => {
    expect(thirdPartyAllowed("/de/fr/travel", true)).toBe(true);
    expect(thirdPartyAllowed("/de/fr/travel", false)).toBe(false);
  });

  it("never opens the mock exam nor the back-office (rule 6)", () => {
    expect(thirdPartyAllowed("/fr/fr/exam", true)).toBe(false);
    expect(thirdPartyAllowed("/fr/fr/exam/", true)).toBe(false);
    expect(thirdPartyAllowed("/admin", true)).toBe(false);
    expect(thirdPartyAllowed("/admin/ads", true)).toBe(false);
    expect(thirdPartyAllowed("/fr/fr/examples", true)).toBe(true);
  });
});

const base = { nonce: "abc12345", dev: false, thirdParty: false, https: true };

describe("buildCsp", () => {
  it("allows only the page's own scripts, by nonce", () => {
    const csp = directivesOf(buildCsp(base));
    expect(csp.get("script-src")).toEqual([
      "'self'",
      "'nonce-abc12345'",
      "'strict-dynamic'",
    ]);
    expect(csp.get("object-src")).toEqual(["'none'"]);
    expect(csp.get("base-uri")).toEqual(["'self'"]);
    expect(csp.get("frame-ancestors")).toEqual(["'none'"]);
    expect(csp.get("form-action")).toEqual(["'self'"]);
  });

  it("blocks every third party while advertising is off", () => {
    const csp = directivesOf(buildCsp(base));
    expect(csp.get("frame-src")).toEqual(["'none'"]);
    expect(csp.get("connect-src")).toEqual(["'self'"]);
    expect(csp.get("img-src")).toEqual(["'self'", "data:", "blob:"]);
  });

  it("opens frames, images and requests over HTTPS only when advertising may run", () => {
    const csp = directivesOf(buildCsp({ ...base, thirdParty: true }));
    expect(csp.get("frame-src")).toEqual(["https:"]);
    expect(csp.get("connect-src")).toEqual(["'self'", "https:"]);
    expect(csp.get("img-src")).toEqual(["'self'", "data:", "blob:", "https:"]);
    // Scripts still need the nonce: the ad script is added by our own code.
    expect(csp.get("script-src")).not.toContain("https:");
  });

  it("allows eval only in development, for React's error overlay", () => {
    expect(
      directivesOf(buildCsp({ ...base, dev: true })).get("script-src"),
    ).toContain("'unsafe-eval'");
    expect(directivesOf(buildCsp(base)).get("script-src")).not.toContain(
      "'unsafe-eval'",
    );
  });

  it("upgrades insecure requests only on an HTTPS site", () => {
    expect(directivesOf(buildCsp(base)).has("upgrade-insecure-requests")).toBe(
      true,
    );
    expect(
      directivesOf(buildCsp({ ...base, https: false })).has(
        "upgrade-insecure-requests",
      ),
    ).toBe(false);
  });

  it("refuses a nonce that could break out of the header", () => {
    expect(() => buildCsp({ ...base, nonce: "a'; script-src *" })).toThrow();
    expect(() => buildCsp({ ...base, nonce: "" })).toThrow();
  });
});
