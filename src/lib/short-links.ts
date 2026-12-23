import { ApiError } from "@/lib/api/errors";
import { getFeatures } from "@/lib/features";

import { routing, type Locale } from "@/i18n/routing";

/** The two printed short links: a clinic's page and a doctor's page. */
export type ShortLinkKind = "clinic" | "doctor";

/** The cookie next-intl keeps the visitor's chosen language in. */
export const LOCALE_COOKIE = "NEXT_LOCALE";

const PAGE: Record<ShortLinkKind, string> = {
  clinic: "clinics",
  doctor: "doctors",
};

export function isLocale(value: string | null | undefined): value is Locale {
  return Boolean(value) && (routing.locales as readonly string[]).includes(value as string);
}

/**
 * The language a printed link opens in: the one the visitor chose last time, then the one their browser asks for,
 * then Arabic. A code printed on a wall carries no language of its own, so the visitor's own choice is the only
 * honest answer.
 */
export function preferredLocale(
  saved: string | null | undefined,
  acceptLanguage: string | null,
  englishEnabled = true,
): Locale {
  // With the English switch off the site serves Arabic only, and the proxy already sends every `/en…` request back to
  // `/ar…`. Choosing English here would make a printed link take that second hop, so it is not chosen at all.
  if (!englishEnabled) return routing.defaultLocale;
  if (isLocale(saved)) return saved;
  for (const part of (acceptLanguage ?? "").split(",")) {
    const tag = part.split(";")[0]?.trim().toLowerCase() ?? "";
    if (isLocale(tag)) return tag;
    // `en-GB` is English: the base tag is the language, the rest is the region.
    const base = tag.split("-")[0] ?? "";
    if (isLocale(base)) return base;
  }
  return routing.defaultLocale;
}

/**
 * Where a printed link lands: the page it names, in the visitor's language. The backend's own `/c/{slug}` and
 * `/d/{slug}` answer 302 to the same two pages, so the backend's short link and the website's land on the same
 * content.
 */
export function shortLinkTarget(kind: ShortLinkKind, slug: string, locale: Locale): string {
  return `/${locale}/${PAGE[kind]}/${encodeURIComponent(slug)}`;
}

/** The language the visitor chose last time, read from the request's own cookies. */
function savedLocale(request: Request): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const pair of header.split(";")) {
    const [name, ...rest] = pair.split("=");
    if (name?.trim() === LOCALE_COOKIE) return decodeURIComponent(rest.join("=").trim());
  }
  return null;
}

/**
 * A printed `/c/{slug}` or `/d/{slug}` link: a 302 to the clinic's or the doctor's page in the visitor's language.
 *
 * The slug is looked up before anything is redirected, because a slug that does not exist is a 404 and never a
 * redirect to the home page: a code on a clinic's wall that lands on somebody else's page is worse than one that
 * says the page is gone.
 */
export async function shortLinkResponse(
  kind: ShortLinkKind,
  slug: string,
  request: Request,
  exists: (locale: Locale, slug: string) => Promise<unknown>,
): Promise<Response> {
  const features = await getFeatures();
  const locale = preferredLocale(
    savedLocale(request),
    request.headers.get("accept-language"),
    features.englishLanguage,
  );

  try {
    await exists(locale, slug);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return new Response(GONE, {
        status: 404,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
    throw error;
  }

  return new Response(null, {
    status: 302,
    headers: { Location: shortLinkTarget(kind, slug, locale) },
  });
}

// Someone scanning a code gets a page, not a blank: the same message in both languages, in the language they read.
const GONE = `<!doctype html>
<html lang="ar" dir="rtl">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>الصفحة غير موجودة</title>
<body style="font-family:system-ui,sans-serif;margin:0;display:grid;place-items:center;min-height:100vh;text-align:center">
<main style="padding:24px;max-width:32rem">
<h1 style="font-size:1.25rem">هذا الرابط لم يعد يعمل.</h1>
<p>العيادة أو الطبيب الذي يشير إليه هذا الرابط غير موجود حاليًا.</p>
<p lang="en" dir="ltr" style="color:#555">This link no longer works: the clinic or doctor it points to is not here.</p>
</main>
</body>
</html>`;
