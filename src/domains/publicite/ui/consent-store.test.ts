import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GOOGLE_VENDOR_ID } from "../domain/consent";

type Callback = (data: unknown, success: boolean) => void;

/** A minimal browser: a document that records scripts, a fake TCF platform. */
function fakeBrowser() {
  const scripts: { src?: string; async?: boolean }[] = [];
  const calls: string[] = [];
  let listener: Callback | undefined;
  const win: Record<string, unknown> = {
    setTimeout: (fn: () => void) => {
      fn();
      return 0;
    },
  };
  vi.stubGlobal("window", win);
  vi.stubGlobal("document", {
    createElement: () => ({}),
    head: { appendChild: (s: { src?: string }) => scripts.push(s) },
  });
  const installPlatform = () => {
    win.__tcfapi = (command: string, _v: number, cb: Callback) => {
      calls.push(command);
      if (command === "addEventListener") listener = cb;
    };
  };
  return {
    scripts,
    calls,
    installPlatform,
    emit: (data: unknown, success = true) => listener?.(data, success),
  };
}

const choice = (granted: boolean) => ({
  eventStatus: "useractioncomplete",
  purpose: { consents: { "1": granted } },
  vendor: { consents: { [String(GOOGLE_VENDOR_ID)]: granted } },
});

describe("consent store (browser side of F39)", () => {
  beforeEach(() => vi.resetModules());
  afterEach(() => vi.unstubAllGlobals());

  it("loads the platform once and follows its signal", async () => {
    const browser = fakeBrowser();
    browser.installPlatform();
    const store = await import("./consent-store");
    expect(store.readConsent()).toBe("unknown");
    expect(store.serverConsent()).toBe("unknown");

    const seen: string[] = [];
    const stop = store.subscribeConsent(() => seen.push(store.readConsent()));
    store.startConsent("https://cmp.example.test/cmp.js");
    store.startConsent("https://cmp.example.test/cmp.js");
    expect(browser.scripts).toEqual([
      { src: "https://cmp.example.test/cmp.js", async: true },
    ]);

    browser.emit(choice(true));
    browser.emit(choice(true));
    browser.emit(choice(false));
    browser.emit(undefined, false);
    expect(seen).toEqual(["granted", "denied"]);
    stop();
    browser.emit(choice(true));
    expect(seen).toHaveLength(2);
    expect(store.readConsent()).toBe("granted");

    store.openConsentChoices();
    expect(browser.calls).toContain("displayConsentUi");
  });

  it("waits for the platform's API, then gives up after 10 seconds", async () => {
    const browser = fakeBrowser();
    const store = await import("./consent-store");
    store.startConsent("https://cmp.example.test/cmp.js");
    expect(browser.calls).toEqual([]);
    store.openConsentChoices();
    expect(store.readConsent()).toBe("unknown");
  });
});
