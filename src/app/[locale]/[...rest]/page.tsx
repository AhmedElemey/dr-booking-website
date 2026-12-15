import { notFound } from "next/navigation";

/**
 * An unknown path under a locale used to fall through to Next's built-in page —
 * "404: This page could not be found.", in English, with no site chrome and no way back —
 * because `[locale]/not-found.tsx` only renders when a page calls `notFound()`.
 *
 * This catch-all is that call. Any unmatched path under /ar or /en now reaches the
 * localized not-found, inside the site's own layout, in the visitor's language.
 */
export default function CatchAll(): never {
  notFound();
}
