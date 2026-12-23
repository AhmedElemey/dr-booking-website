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

/**
 * Whether a page has a doctor on it. A specialty or governorate with none still renders for whoever lands on it, but it
 * does not belong in the sitemap: an indexed page that says "no doctors here yet" costs the site more than it earns.
 */
async function hasDoctors(filter: { specialtyId?: string; region?: string }): Promise<boolean> {
  try {
    const res = await searchDoctors(DEFAULT_LOCALE, { ...filter, pageSize: 1 });
    return res.totalCount > 0;
  } catch {
    // A page the site cannot check is left out: an entry that leads to an empty page is worse than no entry.
    return false;
  }
}

/** The specialty and governorate pages with at least one doctor, one per stable key, in both languages. */
async function seoPagePaths(): Promise<string[]> {
  const paths: string[] = [];
  // Each source on its own: an API that answers one and not the other still gets what it can into the sitemap.
  try {
    const specialties = (await getSpecialties(DEFAULT_LOCALE)).filter((one) => one.slug);
    const listed = await Promise.all(
      specialties.map(async (one) =>
        (await hasDoctors({ specialtyId: one.id })) ? `/specialties/${one.slug}` : null,
      ),
    );
    paths.push(...listed.filter((path): path is string => path !== null));
  } catch {
    // Without the API the sitemap still lists the static pages and the doctors it knows.
  }
  try {
    const places = (await getPlaces(DEFAULT_LOCALE)).filter((one) => one.code);
    const listed = await Promise.all(
      places.map(async (one) =>
        (await hasDoctors({ region: one.nameEn })) ? `/regions/${one.code}` : null,
      ),
    );
    paths.push(...listed.filter((path): path is string => path !== null));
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
