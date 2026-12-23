import { tmpdir } from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

/** Runs against the full stack started by `make up` (Caddy in front). */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:8080",
    trace: "retain-on-failure",
    // Downloads (account export) are written outside the mounted project:
    // on a Windows disk seen from WSL, Chromium cancels them.
    launchOptions: {
      downloadsPath: path.join(tmpdir(), "playwright-downloads"),
    },
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
      testIgnore: ["ads.spec.ts", "rate-limit.spec.ts"],
    },
    // Advertising switches site-wide settings on: it runs alone, after the rest.
    {
      name: "ads",
      use: { ...devices["Desktop Chrome"] },
      testMatch: "ads.spec.ts",
      dependencies: ["chromium"],
    },
    // Uses up the sign-in allowance of the test address: last of all.
    {
      name: "limits",
      testMatch: "rate-limit.spec.ts",
      dependencies: ["ads"],
    },
  ],
});
