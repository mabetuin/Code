import { describe, expect, it } from "vitest";
import { languageEndonym } from "./language-names";

describe("languageEndonym", () => {
  it("names each V1 language in itself, capitalised", () => {
    expect(languageEndonym("fr")).toBe("Français");
    expect(languageEndonym("en")).toBe("English");
    expect(languageEndonym("de")).toBe("Deutsch");
    expect(languageEndonym("es")).toBe("Español");
    expect(languageEndonym("it")).toBe("Italiano");
    expect(languageEndonym("nl")).toBe("Nederlands");
  });
});
