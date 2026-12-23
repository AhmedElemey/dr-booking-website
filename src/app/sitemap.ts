import type { MetadataRoute } from "next";

import { getPlaces, getSpecialties, searchDoctors } from "@/lib/api/server";
import { activeLocales, getFeatures } from "@/lib/features";
import { languageAlternates, localizedUrl } from "@/lib/seo";

// The doctor list comes from the API; regenerate hourly.
export const revalidate = 3600;

const STATIC_PATHS = ["/", "/doctors", "/about", "/contact", "/terms", "/privacy"];
// Pages that need online booking; left out of the sitemap while the website feature is off.
const BOOKING_PATHS = new Set(["/doctors"]);
const DEFAULT_LOCALE = "ar";
const PAGE_SIZE = 100;
const MAX_PAGES = 20;

/** The specialty and governorate pages: one per stable key, in both languages. */
async function seoPagePaths(): Promise<string[]> {
  const paths: string[] = [];
  // Each source on its own: an API that answers one and not the other still gets what it can into the sitemap.
  try {
    const specialties = await getSpecialties(DEFAULT_LOCALE);
    paths.push(...specialties.filter((one) => one.slug).map((one) => `/specialties/${one.slug}`));
  } catch {
    // Without the API the sitemap still lists the static pages and the doctors it knows.
  }
  try {
    const places = await getPlaces(DEFAULT_LOCALE);
    paths.push(...places.filter((one) => one.code).map((one) => `/regions/${one.code}`));
  } catch {
    // Same: a page the site cannot list is not a reason to fail the sitemap.
  }
  return paths;
}

async function doctorSlugs(): Promise<string[]> {
  const slugs: string[] = [];
  try {
    for (let page = 1; page <= MAX_PAGES; page++) {
      const res = await searchDoctors(DEFAULT_LOCALE, { page, pageSize: PAGE_SIZE });
      slugs.push(...res.items.map((d) => d.slug));
      if (page * res.pageSize >= res.totalCount) break;
    }
  } catch {
    // Without the API the sitemap still lists the static pages.
  }
  return slugs;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const features = await getFeatures();
  const locales = activeLocales(features);
  const paths = features.website
    ? [
        ...STATIC_PATHS,
        ...(await doctorSlugs()).map((slug) => `/doctors/${slug}`),
        ...(await seoPagePaths()),
      ]
    : STATIC_PATHS.filter((path) => !BOOKING_PATHS.has(path));

  return paths.flatMap((path) =>
    locales.map((locale) => ({
      url: localizedUrl(locale, path),
      changeFrequency: path === "/" || path === "/doctors" ? ("daily" as const) : ("weekly" as const),
      priority:
        path === "/"
          ? 1
          : path.startsWith("/doctors/") || path.startsWith("/specialties/") || path.startsWith("/regions/")
            ? 0.8
            : 0.6,
      alternates: { languages: languageAlternates(path, undefined, locales) },
    })),
  );
}
