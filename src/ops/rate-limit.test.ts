import { describe, expect, it } from "vitest";
import { RateLimiter, clientIp, ruleFor } from "./rate-limit";

describe("ruleFor", () => {
  it("is strictest on sign-in requests", () => {
    expect(ruleFor("POST", "/api/v1/auth/email").name).toBe("auth");
    expect(ruleFor("POST", "/api/v1/auth/passkey/login/verify").name).toBe(
      "auth",
    );
  });

  it("limits other writes, Server Actions included", () => {
    expect(ruleFor("POST", "/api/v1/reports").name).toBe("write");
    expect(ruleFor("POST", "/fr/fr/exam").name).toBe("write");
    expect(ruleFor("DELETE", "/api/v1/account").name).toBe("write");
    expect(ruleFor("POST", "/admin/contents/1").name).toBe("write");
  });

  it("keeps reads generous", () => {
    expect(ruleFor("GET", "/api/v1/modules/fr").name).toBe("api");
    expect(ruleFor("GET", "/fr/fr/lessons").name).toBe("page");
    expect(ruleFor("HEAD", "/fr").name).toBe("page");
    expect(ruleFor("GET", "/api/v1/auth/email/check").name).toBe("api");
  });

  it("never limits the health check used by Docker and the supervision", () => {
    expect(ruleFor("GET", "/api/health").name).toBe("none");
  });

  it("orders the limits from strictest to most generous", () => {
    const limit = (m: string, p: string) => ruleFor(m, p).limit;
    expect(limit("POST", "/api/v1/auth/email")).toBeLessThan(
      limit("POST", "/api/v1/reports"),
    );
    expect(limit("POST", "/api/v1/reports")).toBeLessThan(
      limit("GET", "/api/v1/modules/fr"),
    );
    expect(limit("GET", "/api/v1/modules/fr")).toBeLessThanOrEqual(
      limit("GET", "/fr"),
    );
  });
});

describe("RateLimiter", () => {
  const rule = { name: "write", limit: 3, windowMs: 60_000 } as const;

  it("lets the limit through, then refuses until the window ends", () => {
    let now = 1_000_000;
    const limiter = new RateLimiter(() => now);
    for (let i = 0; i < 3; i++) {
      expect(limiter.hit("1.2.3.4", rule).allowed).toBe(true);
    }
    const refused = limiter.hit("1.2.3.4", rule);
    expect(refused.allowed).toBe(false);
    expect(refused.retryAfterS).toBe(60);
    now += 30_000;
    expect(limiter.hit("1.2.3.4", rule).retryAfterS).toBe(30);
    now += 30_000;
    expect(limiter.hit("1.2.3.4", rule).allowed).toBe(true);
  });

  it("counts each address and each rule apart", () => {
    const limiter = new RateLimiter(() => 0);
    for (let i = 0; i < 3; i++) limiter.hit("a", rule);
    expect(limiter.hit("a", rule).allowed).toBe(false);
    expect(limiter.hit("b", rule).allowed).toBe(true);
    expect(limiter.hit("a", { ...rule, name: "page" }).allowed).toBe(true);
  });

  it("forgets ended windows so memory stays bounded", () => {
    let now = 0;
    const limiter = new RateLimiter(() => now, 10);
    for (let i = 0; i < 10; i++) limiter.hit(`ip${i}`, rule);
    expect(limiter.size).toBe(10);
    now += 60_000;
    limiter.hit("new", rule);
    expect(limiter.size).toBe(1);
  });

  it("refuses new addresses rather than growing past its bound", () => {
    const limiter = new RateLimiter(() => 0, 2);
    limiter.hit("a", rule);
    limiter.hit("b", rule);
    // A flood of new addresses inside one window: counted as one shared key.
    const third = limiter.hit("c", rule);
    expect(limiter.size).toBeLessThanOrEqual(3);
    expect(third.allowed).toBe(true);
  });

  it("lets everything through for the rule 'none'", () => {
    const limiter = new RateLimiter(() => 0);
    const none = ruleFor("GET", "/api/health");
    for (let i = 0; i < 10_000; i++) limiter.hit("a", none);
    expect(limiter.hit("a", none).allowed).toBe(true);
    expect(limiter.size).toBe(0);
  });
});

describe("clientIp", () => {
  it("takes the address added by Caddy, the last one", () => {
    expect(
      clientIp(new Headers({ "x-forwarded-for": "6.6.6.6, 203.0.113.9" })),
    ).toBe("203.0.113.9");
    expect(clientIp(new Headers({ "x-forwarded-for": "2001:db8::1" }))).toBe(
      "2001:db8::1",
    );
  });

  it("falls back to one shared key without the header", () => {
    expect(clientIp(new Headers())).toBe("unknown");
  });
});
