import { describe, expect, it } from "vitest";
import {
  PILOT_COUNTRIES,
  countryEndonym,
  countryName,
  isCountryCode,
} from "./countries";

describe("pilot countries", () => {
  it("covers the five V1 countries", () => {
    expect([...PILOT_COUNTRIES]).toEqual(["fr", "de", "es", "it", "nl"]);
  });

  it("recognises only pilot country codes", () => {
    expect(isCountryCode("de")).toBe(true);
    expect(isCountryCode("DE")).toBe(false);
    expect(isCountryCode("be")).toBe(false);
    expect(isCountryCode("")).toBe(false);
  });

  it("names a country in the display language", () => {
    expect(countryName("de", "fr")).toBe("Allemagne");
    expect(countryName("de", "en")).toBe("Germany");
    expect(countryName("nl", "it")).toBe("Paesi Bassi");
  });

  it("gives the endonym in the country's first official language", () => {
    expect(countryEndonym("de")).toEqual({ name: "Deutschland", lang: "de" });
    expect(countryEndonym("es")).toEqual({ name: "España", lang: "es" });
  });
});
