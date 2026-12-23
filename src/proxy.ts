import { NextRequest, NextResponse } from "next/server";
import createMiddleware from "next-intl/middleware";
import { adsMayRunCached } from "./domains/publicite/infra/ads-csp";
import { getEnv, isProductionBuild } from "./env";
import { routing } from "./i18n/routing";
import { buildCsp, thirdPartyAllowed } from "./ops/csp";
import { RateLimiter, clientIp, ruleFor } from "./ops/rate-limit";

const handleI18nRouting = createMiddleware(routing);
const limiter = new RateLimiter();

/**
 * Every request but static files: limit per client address, then, for pages,
 * a Content Security Policy with a fresh nonce and the language routing.
 */
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const env = getEnv();

  if (env.RATE_LIMIT === "on") {
    const rule = ruleFor(request.method, pathname);
    const result = limiter.hit(clientIp(request.headers), rule);
    if (!result.allowed) {
      return new NextResponse("Trop de requêtes. Réessayez dans un instant.", {
        status: 429,
        headers: {
          "Retry-After": String(result.retryAfterS),
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
        },
      });
    }
  }

  if (pathname.startsWith("/api/")) return NextResponse.next();

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCsp({
    nonce,
    dev: !isProductionBuild,
    thirdParty: thirdPartyAllowed(pathname, await adsMayRunCached()),
    https: env.APP_URL.startsWith("https://"),
  });
  // Next.js reads the nonce from the request's policy and puts it on its scripts.
  const headers = new Headers(request.headers);
  headers.set("content-security-policy", csp);
  headers.set("x-nonce", nonce);

  // The back-office (/admin) is in French only, outside the language routes.
  const response =
    pathname === "/admin" || pathname.startsWith("/admin/")
      ? NextResponse.next({ request: { headers } })
      : handleI18nRouting(new NextRequest(request, { headers }));
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      // Static files (with an extension) are served without the proxy.
      source: "/((?!_next/static|_next/image|_vercel|.*\\..*).*)",
    },
  ],
};
