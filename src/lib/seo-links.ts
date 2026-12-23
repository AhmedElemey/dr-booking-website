import { getPlaces, searchDoctors } from "@/lib/api/server";
import type { PlaceGovernorate, Specialty } from "@/lib/api/types";

import { seoPagePath } from "./seo-pages";

/**
 * Whether a page has a doctor on it. A specialty or governorate with none still renders for whoever lands on it, but it
 * is neither listed in the sitemap nor linked from the footer: a link to "no doctors here yet" costs more than it earns.
 */
export async function hasDoctors(
  filter: { specialtyId?: string; region?: string },
  locale = "ar",
): Promise<boolean> {
  try {
    const res = await searchDoctors(locale, { ...filter, pageSize: 1 });
    return res.totalCount > 0;
  } catch {
    // A page that cannot be checked is left out: a link that leads to an empty page is worse than no link.
    return false;
  }
}

/** Where a specialty tile on the home page leads: its own page, or the filtered list for one that has no slug yet. */
export function specialtyHref(specialty: Pick<Specialty, "id" | "slug">): string {
  return specialty.slug ? seoPagePath("specialty", specialty.slug) : `/doctors?specialtyId=${specialty.id}`;
}

/** The governorates the footer links to: those with a stable code and at least one doctor. Never throws. */
export async function areasWithDoctors(locale: string): Promise<PlaceGovernorate[]> {
  let places: PlaceGovernorate[];
  try {
    places = (await getPlaces(locale)).filter((one) => one.code);
  } catch {
    return [];
  }
  const checks = await Promise.all(places.map((one) => hasDoctors({ region: one.nameEn }, locale)));
  return places.filter((_, index) => checks[index]);
}
