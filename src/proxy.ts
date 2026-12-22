import type { NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

const handleI18nRouting = createMiddleware(routing);

/** Redirects "/" to the visitor's language and validates the locale prefix. */
export function proxy(request: NextRequest) {
  return handleI18nRouting(request);
}

export const config = {
  // The back-office (/admin) is in French only, outside the language routes.
  matcher: "/((?!api|admin|_next|_vercel|.*\\..*).*)",
};
