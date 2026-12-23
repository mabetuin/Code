/**
 * Content Security Policy, built for each page request (one nonce per
 * response, see the Next.js guide "Content Security Policy").
 *
 * Scripts: only those carrying the nonce, and those they add themselves
 * ('strict-dynamic'), which is how the consent platform and the AdSense
 * script are loaded. Frames, images and requests to other sites over HTTPS
 * are allowed only while advertising may run (decision D79).
 */
export type CspOptions = {
  nonce: string;
  /** `next dev`: React needs eval for its error overlay. */
  dev: boolean;
  /** Advertising switched on with a provider and a consent platform. */
  thirdParty: boolean;
  /** The public address is HTTPS: ask the browser to upgrade sub-requests. */
  https: boolean;
};

const NONCE = /^[A-Za-z0-9+/=_-]{8,}$/;

export function buildCsp(options: CspOptions): string {
  if (!NONCE.test(options.nonce)) throw new Error("invalid CSP nonce");
  const third = options.thirdParty;
  const directives: [string, ...string[]][] = [
    ["default-src", "'self'"],
    [
      "script-src",
      "'self'",
      `'nonce-${options.nonce}'`,
      "'strict-dynamic'",
      ...(options.dev ? ["'unsafe-eval'"] : []),
    ],
    // Style attributes (fixed ad size, scene canvas) and the ad scripts' own
    // styles: inline styles stay allowed, see D79.
    ["style-src", "'self'", "'unsafe-inline'"],
    ["img-src", "'self'", "data:", "blob:", ...(third ? ["https:"] : [])],
    ["font-src", "'self'"],
    ["media-src", "'self'", "blob:"],
    ["connect-src", "'self'", ...(third ? ["https:"] : [])],
    ["frame-src", ...(third ? ["https:"] : ["'none'"])],
    ["worker-src", "'self'", "blob:"],
    ["manifest-src", "'self'"],
    ["object-src", "'none'"],
    ["base-uri", "'self'"],
    ["form-action", "'self'"],
    ["frame-ancestors", "'none'"],
  ];
  if (options.https) directives.push(["upgrade-insecure-requests"]);
  return directives.map((d) => d.join(" ")).join("; ");
}

/** The mock exam and the back-office never let a third party in (rule 6). */
export function thirdPartyAllowed(pathname: string, adsMayRun: boolean) {
  if (!adsMayRun) return false;
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return false;
  return !/\/exam(\/|$)/.test(pathname);
}

/** Reads a policy back into its directives (tests and diagnostics). */
export function directivesOf(policy: string): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const part of policy.split(";")) {
    const [name, ...values] = part.trim().split(/\s+/);
    if (name) map.set(name, values);
  }
  return map;
}
