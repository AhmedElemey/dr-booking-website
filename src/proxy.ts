import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";

import { getFeatures } from "./lib/features";
import { englishRedirect } from "./lib/locale-gate";
import { routing } from "./i18n/routing";

// Redirects / to the visitor's locale (/ar by default) and keeps the locale prefix on every page.
const intl = createMiddleware(routing);
// Used while the English language switch is off: Arabic only, no locale negotiation.
const arabicOnly = createMiddleware({ locales: ["ar"], defaultLocale: "ar", localeDetection: false });

export default async function proxy(request: NextRequest) {
  const features = await getFeatures();
  const target = englishRedirect(request.nextUrl.pathname, features.englishLanguage);
  if (target) {
    const url = request.nextUrl.clone();
    url.pathname = target;
    return NextResponse.redirect(url, 308);
  }
  return features.englishLanguage ? intl(request) : arabicOnly(request);
}

export const config = {
  // Skip API routes, Next internals, files with an extension, and the two printed short links (`/c/{slug}` and
  // `/d/{slug}`). The short links are route handlers at the app root and answer in the visitor's own language; the
  // locale negotiation here would rewrite `/c/x` to `/ar/c/x`, which is not a route, so a printed code would 404.
  matcher: "/((?!api|trpc|_next|_vercel|c/|d/|.*\\..*).*)",
};

/** Whether this path goes through the proxy above. The matcher is the rule, so the test asks it directly. */
export function matchedByProxy(pathname: string): boolean {
  return new RegExp(`^${config.matcher}$`).test(pathname);
}
