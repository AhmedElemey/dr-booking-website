import { unstable_cache } from "next/cache";

import type { PlaceGovernorate } from "@/lib/api/types";

import { areasWithDoctors } from "./seo-links";

const loadAreas = unstable_cache(
  // Strict: a failed lookup throws, so a half-empty list is never stored for the hour.
  (locale: string) => areasWithDoctors(locale, true),
  ["footer-areas"],
  { revalidate: 3600 },
);

/** The footer's area links, cached for an hour. Any failure gives no links; it never throws and never caches one. */
export async function cachedAreasWithDoctors(locale: string): Promise<PlaceGovernorate[]> {
  try {
    return await loadAreas(locale);
  } catch {
    return [];
  }
}
