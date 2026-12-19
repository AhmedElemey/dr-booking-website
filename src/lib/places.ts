import type { PlaceGovernorate } from "./api/types";

/**
 * The names the site shows for a governorate or a city, keyed by the value the API filters on.
 *
 * A clinic stores its governorate and city as English text and the catalogue filters on exactly that value, so the
 * filter value has to stay as the API returns it. What the patient reads is the platform's place list, which carries
 * both names: a town the console adds is therefore labelled in the right language on the site the moment it exists,
 * instead of needing a hand-written map beside it.
 */
export type PlaceLabels = {
  regions: Map<string, string>;
  cities: Map<string, string>;
};

const key = (value: string) => value.trim().toLowerCase();

export function placeLabels(governorates: PlaceGovernorate[], locale: string): PlaceLabels {
  const regions = new Map<string, string>();
  const cities = new Map<string, string>();
  for (const governorate of governorates) {
    const governorateName = locale === "ar" ? governorate.nameAr : governorate.nameEn;
    regions.set(key(governorate.nameEn), governorateName);
    regions.set(key(governorate.nameAr), governorateName);
    for (const city of governorate.cities) {
      const cityName = locale === "ar" ? city.nameAr : city.nameEn;
      cities.set(key(city.nameEn), cityName);
      cities.set(key(city.nameAr), cityName);
    }
  }
  return { regions, cities };
}

/** An empty set of labels: a page that could not read the list shows the API's own value. */
export const noPlaceLabels: PlaceLabels = { regions: new Map(), cities: new Map() };
