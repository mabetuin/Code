import { describe, expect, it } from "vitest";
import { assetsIn, modulePages } from "./pages";

describe("modulePages", () => {
  it("lists the learning pages of one country in one language", () => {
    const pages = modulePages("de", "fr", {
      national: ["alcohol"],
      common: ["fatigue"],
    });
    expect(pages).toContain("/de/fr");
    expect(pages).toContain("/de/fr/lessons/alcohol");
    expect(pages).toContain("/de/lessons/fatigue?from=fr");
    expect(pages).toContain("/de/fr/practice/traffic");
    expect(pages).toContain("/de/fr/exam");
    expect(pages).toContain("/de/signs?country=fr");
    expect(pages.some((p) => p.includes("account"))).toBe(false);
    expect(new Set(pages).size).toBe(pages.length);
  });
});

describe("assetsIn", () => {
  it("finds scripts, styles, fonts and images of a page", () => {
    const html = `
      <link rel="stylesheet" href="/_next/static/css/a1.css"/>
      <script src="/_next/static/chunks/main-1.js" async></script>
      <img src="/signs/stop.svg" alt="">
      <video poster="/scenes/fr/stop-sign/poster.jpg"></video>
      self.__next_f.push([1,"3:I[\\"static/chunks/app-9.js\\"]"])
      <a href="/de/fr/lessons">Lessons</a>`;
    expect(assetsIn(html)).toEqual([
      "/_next/static/chunks/app-9.js",
      "/_next/static/chunks/main-1.js",
      "/_next/static/css/a1.css",
      "/scenes/fr/stop-sign/poster.jpg",
      "/signs/stop.svg",
    ]);
  });

  it("finds fonts referenced by a stylesheet", () => {
    expect(assetsIn("src:url(/_next/static/media/inter.woff2) format")).toEqual(
      ["/_next/static/media/inter.woff2"],
    );
  });
});
