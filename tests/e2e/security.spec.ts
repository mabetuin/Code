import { expect, test, type Page } from "@playwright/test";

/** Records every CSP violation the browser reports on the page. */
async function watchViolations(page: Page) {
  const violations: string[] = [];
  page.on("console", (message) => {
    if (/Content Security Policy/i.test(message.text())) {
      violations.push(message.text());
    }
  });
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      console.error(
        `Content Security Policy violation: ${event.violatedDirective} ${event.blockedURI}`,
      );
    });
  });
  return violations;
}

const directive = (policy: string, name: string) =>
  policy
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name} `) || part === name);

test.describe("security headers", () => {
  test("every page gets its own nonce, carried by all its scripts", async ({
    page,
    request,
  }) => {
    const first = await request.get("/fr/fr");
    const second = await request.get("/fr/fr");
    const policy = first.headers()["content-security-policy"] ?? "";
    const nonce = /'nonce-([^']+)'/.exec(policy)?.[1];
    expect(nonce).toBeTruthy();
    expect(second.headers()["content-security-policy"]).not.toContain(nonce);
    expect(directive(policy, "script-src")).toContain("'strict-dynamic'");
    expect(directive(policy, "object-src")).toBe("object-src 'none'");
    expect(directive(policy, "frame-ancestors")).toBe("frame-ancestors 'none'");

    expect(first.headers()["x-content-type-options"]).toBe("nosniff");
    expect(first.headers()["x-frame-options"]).toBe("DENY");
    expect(first.headers()["referrer-policy"]).toBe(
      "strict-origin-when-cross-origin",
    );
    expect(first.headers()["cross-origin-opener-policy"]).toBe("same-origin");
    expect(first.headers()["permissions-policy"]).toContain("camera=()");
    expect(first.headers()["server"]).toBeUndefined();
    expect(first.headers()["x-powered-by"]).toBeUndefined();

    await page.goto("/fr/fr");
    // Executable scripts only: a JSON-LD data block is never run.
    const scripts = await page
      .locator("script:not([type='application/ld+json'])")
      .evaluateAll((nodes) => nodes.map((n) => (n as HTMLScriptElement).nonce));
    expect(scripts.length).toBeGreaterThan(0);
    for (const value of scripts) expect(value).not.toBe("");
  });

  test("the mock exam and the back-office never open third-party frames", async ({
    request,
  }) => {
    for (const path of ["/fr/fr/exam", "/admin"]) {
      const policy =
        (await request.get(path)).headers()["content-security-policy"] ?? "";
      expect(directive(policy, "frame-src")).toBe("frame-src 'none'");
      expect(directive(policy, "connect-src")).toBe("connect-src 'self'");
    }
  });

  for (const path of [
    "/fr",
    "/de/de/lessons",
    "/fr/fr/exam",
    "/fr/fr/practice",
    "/fr/fr/scenes",
    "/fr/signs",
    "/fr/account",
    "/admin",
  ]) {
    test(`no CSP violation on ${path}`, async ({ page }) => {
      const violations = await watchViolations(page);
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      expect(violations).toEqual([]);
    });
  }

  test("the health check reports the version and is never cached", async ({
    request,
  }) => {
    const response = await request.get("/api/health");
    expect(response.status()).toBe(200);
    expect(response.headers()["cache-control"]).toBe("no-store");
    expect(await response.json()).toMatchObject({
      status: "ok",
      database: "ok",
      version: expect.any(String),
    });
  });
});
