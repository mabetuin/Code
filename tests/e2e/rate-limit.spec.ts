import { expect, test } from "@playwright/test";

/**
 * Runs last (project "limits"): it uses up the sign-in allowance of the
 * address the tests come from, then waits for the window to end so that a
 * following run starts clean.
 */
test("sign-in requests are limited per address, then allowed again", async ({
  request,
}) => {
  test.setTimeout(120_000);
  const send = (headers: Record<string, string> = {}) =>
    request.post("/api/v1/auth/email/check", {
      data: { token: "not-a-real-token" },
      headers: {
        origin: new URL(test.info().project.use.baseURL!).origin,
        ...headers,
      },
    });

  let limited = null;
  for (let i = 0; i < 150 && !limited; i++) {
    const response = await send();
    if (response.status() === 429) limited = response;
  }
  expect(limited, "no 429 after 150 sign-in requests").not.toBeNull();
  const retryAfter = Number(limited!.headers()["retry-after"]);
  expect(retryAfter).toBeGreaterThan(0);
  expect(retryAfter).toBeLessThanOrEqual(60);

  // A forged address does not reset the count: Caddy sets the header itself.
  expect((await send({ "x-forwarded-for": "198.51.100.7" })).status()).toBe(
    429,
  );
  // Reading pages is still possible meanwhile.
  expect((await request.get("/fr")).status()).toBe(200);

  await new Promise((resolve) => setTimeout(resolve, (retryAfter + 1) * 1000));
  expect((await send()).status()).not.toBe(429);
});
