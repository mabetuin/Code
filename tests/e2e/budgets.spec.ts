import { mkdirSync, writeFileSync } from "node:fs";
import { expect, test, type CDPSession, type Page } from "@playwright/test";

/**
 * Lab budgets (prompt « Qualité attendue », N03, N09, N14), run last and
 * alone (project "budgets") so that other tests do not share the processor.
 *
 * Lab conditions, Lighthouse "mobile" values applied by Chromium itself:
 * Pixel 7 screen, 150 ms round trip, 1.6 Mbit/s down, 750 kbit/s up, processor
 * slowed four times, empty cache. This is not the field measure that N03 asks
 * for (75th percentile of real visits), which needs production traffic.
 */
const MiB = 1024 * 1024;
const OUT = "test-results/budgets";

function save(name: string, data: unknown) {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(`${OUT}/${name}.json`, `${JSON.stringify(data, null, 2)}\n`);
  test
    .info()
    .annotations.push({ type: "mesure", description: JSON.stringify(data) });
}

async function throttle(page: Page): Promise<CDPSession> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  return cdp;
}

/** Collects LCP, CLS (shifts without recent input) and event durations. */
async function observe(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as {
      __lcp: number;
      __cls: number;
      __events: number[];
    };
    w.__lcp = 0;
    w.__cls = 0;
    w.__events = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) w.__lcp = e.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as (PerformanceEntry & {
        value: number;
        hadRecentInput: boolean;
      })[])
        if (!e.hadRecentInput) w.__cls += e.value;
    }).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) w.__events.push(e.duration);
    }).observe({
      type: "event",
      buffered: true,
      durationThreshold: 16,
    } as PerformanceObserverInit);
  });
}

const read = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as {
      __lcp: number;
      __cls: number;
      __events: number[];
    };
    return {
      lcpMs: Math.round(w.__lcp),
      cls: Math.round(w.__cls * 1000) / 1000,
      slowestEventMs: Math.max(0, ...w.__events),
    };
  });

test.describe.configure({ mode: "serial" });
// First visits only: the service worker would serve the files from its cache,
// outside both the measure and the slowed network.
test.use({ serviceWorkers: "block" });

const LESSONS = [
  "/fr/fr/lessons/speed-limits",
  "/fr/fr/lessons/alcohol",
  "/fr/de/lessons/speed-limits",
  "/fr/de/lessons/alcohol",
  "/fr/lessons/blind-spots",
  "/fr/lessons/fatigue",
  "/fr/lessons/reaction-distance",
];

test("a lesson page weighs at most 1 MB, video and simulation aside (N09)", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  const types = new Map<string, string>();
  const urls = new Map<string, string>();
  let bytes = 0;
  cdp.on("Network.responseReceived", (e) => {
    types.set(e.requestId, e.type);
    urls.set(e.requestId, e.response.url);
  });
  cdp.on("Network.loadingFinished", (e) => {
    const type = types.get(e.requestId);
    const url = urls.get(e.requestId) ?? "";
    // Video and the 3D scenes are loaded on demand, outside the budget.
    if (type === "Media" || url.includes("/scenes/")) return;
    bytes += e.encodedDataLength;
  });

  const results: { path: string; kB: number }[] = [];
  for (const path of LESSONS) {
    bytes = 0;
    await page.goto(path, { waitUntil: "networkidle" });
    // Lazy images below the fold count too.
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForLoadState("networkidle");
    results.push({ path, kB: Math.round(bytes / 1024) });
  }
  save("lesson-weight", results);
  for (const { path, kB } of results) {
    expect(kB * 1024, `${path}: ${kB} kB`).toBeLessThanOrEqual(MiB);
  }
});

const PAGES = [
  "/fr",
  "/fr/fr",
  "/fr/fr/lessons/speed-limits",
  "/fr/lessons/blind-spots",
  "/fr/fr/travel",
  "/fr/signs",
  "/fr/compare/fr/it",
  "/fr/fr/practice/traffic",
  "/fr/fr/exam",
  "/fr/fr/scenes",
  "/fr/fr/progress",
  "/fr/account",
];

test("lab LCP ≤ 2.5 s and CLS ≤ 0.1 on the main pages, slow mobile (N03, N14)", async ({
  page,
}) => {
  test.setTimeout(300_000);
  await observe(page);
  await throttle(page);
  const results: { path: string; lcpMs: number; cls: number }[] = [];
  for (const path of PAGES) {
    await page.goto(path, { waitUntil: "load" });
    // Late shifts (fonts, images, client components) are counted too.
    await page.waitForTimeout(3000);
    const { lcpMs, cls } = await read(page);
    results.push({ path, lcpMs, cls });
  }
  save("lcp-cls", results);
  for (const r of results) {
    expect(r.lcpMs, `${r.path}: LCP ${r.lcpMs} ms`).toBeGreaterThan(0);
    expect(r.lcpMs, `${r.path}: LCP ${r.lcpMs} ms`).toBeLessThanOrEqual(2500);
    expect(r.cls, `${r.path}: CLS ${r.cls}`).toBeLessThanOrEqual(0.1);
  }
});

test("lab responsiveness: answering a question reacts within 200 ms, slow mobile (N03, INP)", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await observe(page);
  await throttle(page);
  await page.goto("/fr/fr/practice/traffic", { waitUntil: "networkidle" });
  await page.locator("fieldset input").first().check();
  await page.getByRole("button", { name: "Valider" }).click();
  await expect(page.getByRole("status")).toBeVisible();
  await page.waitForTimeout(500);
  const { slowestEventMs } = await read(page);
  save("interaction", { path: "/fr/fr/practice/traffic", slowestEventMs });
  expect(slowestEventMs).toBeLessThanOrEqual(200);
});
