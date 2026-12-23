/**
 * Request limits per client address, applied by the proxy (src/proxy.ts).
 *
 * Fixed one-minute windows, kept in the memory of the process: enough for one
 * application instance (decision D80). The figures stop floods, not people: a
 * class behind one school address must fit, and Next.js prefetches every link
 * in view (each prefetch is a page request). Sign-in links keep their own
 * limit per e-mail address (phase 5).
 */
export type RateRule = {
  name: "auth" | "write" | "api" | "page" | "none";
  limit: number;
  windowMs: number;
};

const MINUTE = 60_000;
const RULES = {
  auth: { name: "auth", limit: 100, windowMs: MINUTE },
  write: { name: "write", limit: 600, windowMs: MINUTE },
  api: { name: "api", limit: 3000, windowMs: MINUTE },
  page: { name: "page", limit: 3000, windowMs: MINUTE },
  none: { name: "none", limit: Infinity, windowMs: MINUTE },
} as const satisfies Record<RateRule["name"], RateRule>;

const READS = new Set(["GET", "HEAD", "OPTIONS"]);

export function ruleFor(method: string, pathname: string): RateRule {
  if (pathname === "/api/health") return RULES.none;
  const read = READS.has(method.toUpperCase());
  if (!read && pathname.startsWith("/api/v1/auth/")) return RULES.auth;
  if (!read) return RULES.write;
  return pathname.startsWith("/api/") ? RULES.api : RULES.page;
}

export type RateResult = {
  allowed: boolean;
  limit: number;
  remaining: number;
  /** Seconds until the window ends. */
  retryAfterS: number;
};

type Window = { start: number; count: number };

/** Key used once the table is full: a flood of new addresses shares it. */
const OVERFLOW = "\u0000overflow";

export class RateLimiter {
  private readonly windows = new Map<string, Window>();

  constructor(
    private readonly now: () => number = Date.now,
    private readonly maxKeys = 50_000,
  ) {}

  get size() {
    return this.windows.size;
  }

  hit(address: string, rule: RateRule): RateResult {
    if (rule.name === "none") {
      return {
        allowed: true,
        limit: rule.limit,
        remaining: rule.limit,
        retryAfterS: 0,
      };
    }
    const now = this.now();
    let key = `${rule.name}|${address}`;
    let window = this.windows.get(key);
    if (window && now - window.start >= rule.windowMs) window = undefined;
    if (!window) {
      if (this.windows.size >= this.maxKeys) this.prune(now);
      if (this.windows.size >= this.maxKeys) {
        key = `${rule.name}|${OVERFLOW}`;
        window = this.windows.get(key);
        if (window && now - window.start >= rule.windowMs) window = undefined;
      }
    }
    window ??= { start: now, count: 0 };
    window.count += 1;
    this.windows.set(key, window);
    const retryAfterS = Math.ceil((window.start + rule.windowMs - now) / 1000);
    return {
      allowed: window.count <= rule.limit,
      limit: rule.limit,
      remaining: Math.max(0, rule.limit - window.count),
      retryAfterS,
    };
  }

  /** Drops the windows that have ended (all rules last one minute). */
  private prune(now: number) {
    for (const [key, window] of this.windows) {
      if (now - window.start >= MINUTE) this.windows.delete(key);
    }
  }
}

/**
 * The visitor's address. Caddy, the only way in, replaces any X-Forwarded-For
 * sent by the client with the address it sees; the last entry is kept so a
 * forged value placed before it is never trusted.
 */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  const last = forwarded?.split(",").at(-1)?.trim();
  return last || "unknown";
}
