import { describe, expect, it } from "vitest";
import {
  DEFAULT_CONSENT_AGE,
  consentAgeFor,
  isResidenceCountry,
  needsParentalConsent,
  RESIDENCE_COUNTRIES,
} from "./age";

const table = [
  { countryCode: "fr", age: 15 },
  { countryCode: "es", age: 14 },
  { countryCode: "de", age: null },
];

describe("consentAgeFor", () => {
  it("uses the sourced national value", () => {
    expect(consentAgeFor("fr", table)).toEqual({ age: 15, sourced: true });
    expect(consentAgeFor("es", table)).toEqual({ age: 14, sourced: true });
  });

  it("applies 16 when the country has no sourced value", () => {
    expect(consentAgeFor("de", table)).toEqual({
      age: DEFAULT_CONSENT_AGE,
      sourced: false,
    });
    expect(consentAgeFor("pt", table)).toEqual({ age: 16, sourced: false });
  });
});

describe("needsParentalConsent", () => {
  it("asks for a parent only below the national age", () => {
    expect(needsParentalConsent("under_consent_age")).toBe(true);
    expect(needsParentalConsent("minor_over_consent_age")).toBe(false);
    expect(needsParentalConsent("adult")).toBe(false);
    expect(needsParentalConsent("unknown")).toBe(false);
  });
});

describe("residence countries", () => {
  it("lists the 27 member states", () => {
    expect(RESIDENCE_COUNTRIES).toHaveLength(27);
    expect(new Set(RESIDENCE_COUNTRIES).size).toBe(27);
    expect(isResidenceCountry("fr")).toBe(true);
    expect(isResidenceCountry("gb")).toBe(false);
  });
});
