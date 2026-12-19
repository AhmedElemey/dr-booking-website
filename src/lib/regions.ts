import type { PlaceLabels } from "./places";

// The API stores `region` as plain text (English, not localized) and filters on that exact
// value, so the filter value stays as the API returns it and only the label is translated.
const AR_REGION_NAMES: Record<string, string> = {
  cairo: "القاهرة",
  giza: "الجيزة",
  alexandria: "الإسكندرية",
  dakahlia: "الدقهلية",
  gharbia: "الغربية",
  "port said": "بورسعيد",
  suez: "السويس",
  ismailia: "الإسماعيلية",
  luxor: "الأقصر",
  aswan: "أسوان",
  "red sea": "البحر الأحمر",
  "south sinai": "جنوب سيناء",
};

export function regionLabel(region: string, locale: string, labels?: PlaceLabels): string {
  const fromList = labels?.regions.get(region.trim().toLowerCase());
  if (fromList) return fromList;
  return locale === "ar" ? (AR_REGION_NAMES[region.trim().toLowerCase()] ?? region) : region;
}
