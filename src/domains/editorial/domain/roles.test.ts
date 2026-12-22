import { describe, expect, it } from "vitest";
import {
  COMMON_SCOPE,
  can,
  grantError,
  scopeOfCountry,
  type Grant,
} from "./roles";

const author = (country: string): Grant => ({
  role: "author",
  country,
  locale: null,
});
const expert = (country: string): Grant => ({
  role: "expert",
  country,
  locale: null,
});
const translator = (locale: string): Grant => ({
  role: "translator",
  country: null,
  locale,
});
const admin: Grant = { role: "admin", country: null, locale: null };

describe("grant shape (F22)", () => {
  it("scopes authors and experts by country, or the common core", () => {
    expect(grantError(author("fr"))).toBeNull();
    expect(grantError(expert(COMMON_SCOPE))).toBeNull();
    expect(grantError({ role: "expert", country: null, locale: null })).toBe(
      "country_required",
    );
    expect(grantError({ role: "author", country: "xx", locale: null })).toBe(
      "unknown_country",
    );
    expect(grantError({ role: "expert", country: "fr", locale: "de" })).toBe(
      "locale_not_allowed",
    );
  });

  it("scopes translators and reviewers by language", () => {
    expect(grantError(translator("de"))).toBeNull();
    expect(grantError({ role: "reviewer", country: null, locale: null })).toBe(
      "locale_required",
    );
    expect(grantError({ role: "reviewer", country: null, locale: "pt" })).toBe(
      "unknown_locale",
    );
    expect(
      grantError({ role: "translator", country: "fr", locale: "de" }),
    ).toBe("country_not_allowed");
  });

  it("gives the administrator no scope", () => {
    expect(grantError(admin)).toBeNull();
    expect(grantError({ role: "admin", country: "fr", locale: null })).toBe(
      "country_not_allowed",
    );
  });
});

describe("rights", () => {
  it("matches the scope exactly", () => {
    const grants = [author("fr"), translator("de")];
    expect(can(grants, "author", { country: "fr" })).toBe(true);
    expect(can(grants, "author", { country: "de" })).toBe(false);
    expect(can(grants, "author", { country: COMMON_SCOPE })).toBe(false);
    expect(can(grants, "translator", { locale: "de" })).toBe(true);
    expect(can(grants, "translator", { locale: "it" })).toBe(false);
  });

  it("does not let the administrator edit or validate", () => {
    expect(can([admin], "expert", { country: "fr" })).toBe(false);
    expect(can([admin], "admin", {})).toBe(true);
  });

  it("maps the common core to its own scope", () => {
    expect(scopeOfCountry(null)).toBe(COMMON_SCOPE);
    expect(scopeOfCountry("de")).toBe("de");
  });
});
