import { describe, expect, it } from "vitest";
import { THEMES, parseTheme } from "./theme";

describe("parseTheme", () => {
  it("keeps a known theme", () => {
    for (const theme of THEMES) expect(parseTheme(theme)).toBe(theme);
  });

  it("falls back to the system preference otherwise", () => {
    expect(parseTheme(undefined)).toBe("system");
    expect(parseTheme(null)).toBe("system");
    expect(parseTheme("purple")).toBe("system");
  });
});
