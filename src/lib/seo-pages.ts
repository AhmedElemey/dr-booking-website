import type { PlaceGovernorate, Specialty } from "@/lib/api/types";

/** A public page that lists doctors: one specialty, or one governorate. */
export type SeoPageKind = "specialty" | "region";

/** The page's own path under the locale (`/specialties/dentistry`). */
export function seoPagePath(kind: SeoPageKind, key: string): string {
  return kind === "specialty" ? `/specialties/${encodeURIComponent(key)}` : `/regions/${encodeURIComponent(key)}`;
}

export function specialtyBySlug(specialties: readonly Specialty[], slug: string): Specialty | undefined {
  return specialties.find((specialty) => specialty.slug === slug);
}

export function governorateByCode(places: readonly PlaceGovernorate[], code: string): PlaceGovernorate | undefined {
  return places.find((place) => place.code === code);
}

/**
 * What the search engine is told about a list page: the page itself, the doctors on it and the clinic that answers.
 * No patient data, no prices, no ratings: a page that lists doctors says who they are and where they work.
 */
export function doctorsListJsonLd(input: {
  name: string;
  description: string;
  url: string;
  doctors: readonly { name: string; url: string }[];
  language: string;
}): string {
  const graph = {
    "@context": "https://schema.org",
    "@type": "MedicalWebPage",
    name: input.name,
    description: input.description,
    url: input.url,
    inLanguage: input.language,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: input.doctors.length,
      itemListElement: input.doctors.map((doctor, index) => ({
        "@type": "ListItem",
        position: index + 1,
        item: { "@type": "Physician", name: doctor.name, url: doctor.url },
      })),
    },
  };
  return JSON.stringify(graph).replace(/</g, "\\u003c");
}
