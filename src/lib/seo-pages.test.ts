import { describe, expect, it } from "vitest";

import type { PlaceGovernorate, Specialty } from "@/lib/api/types";
import { doctorsListJsonLd, governorateByCode, seoPagePath, specialtyBySlug } from "@/lib/seo-pages";

const specialties: Specialty[] = [
  { id: "s1", name: "Dentistry", slug: "dentistry" },
  { id: "s2", name: "Cardiology", slug: "cardiology" },
];

const places: PlaceGovernorate[] = [
  { id: "g1", code: "cairo", name: "Cairo", nameAr: "القاهرة", nameEn: "Cairo", cities: [] },
  { id: "g2", code: "dakahlia", name: "Dakahlia", nameAr: "الدقهلية", nameEn: "Dakahlia", cities: [] },
];

describe("the specialty and region pages", () => {
  it("addresses a page by the slug or the code the platform keeps stable", () => {
    expect(seoPagePath("specialty", "dentistry")).toBe("/specialties/dentistry");
    expect(seoPagePath("region", "dakahlia")).toBe("/regions/dakahlia");
    expect(seoPagePath("region", "a b/c")).toBe("/regions/a%20b%2Fc");
  });

  it("finds the specialty or governorate the address names, and nothing for an unknown one", () => {
    expect(specialtyBySlug(specialties, "cardiology")?.id).toBe("s2");
    expect(specialtyBySlug(specialties, "nowhere")).toBeUndefined();
    expect(governorateByCode(places, "cairo")?.id).toBe("g1");
    expect(governorateByCode(places, "nowhere")).toBeUndefined();
  });

  it("tells the search engine about the doctors on the page and nothing about patients", () => {
    const json = doctorsListJsonLd({
      name: "Dentistry doctors",
      description: "Doctors who practise Dentistry.",
      url: "https://drbooking.test/ar/specialties/dentistry",
      language: "ar",
      doctors: [{ name: "Sara <Hassan>", url: "https://drbooking.test/ar/doctors/sara-hassan" }],
    });
    const parsed = JSON.parse(json);

    expect(parsed["@type"]).toBe("MedicalWebPage");
    expect(parsed.inLanguage).toBe("ar");
    expect(parsed.mainEntity.numberOfItems).toBe(1);
    expect(parsed.mainEntity.itemListElement[0].item["@type"]).toBe("Physician");
    expect(json).not.toContain("<Hassan>");
    expect(json).toContain("\\u003c");
  });
});

describe("links to the specialty and governorate pages", () => {
  it("sends a specialty tile to its own page, and to the filtered list while it has no slug", async () => {
    const { specialtyHref } = await import("./seo-links");
    expect(specialtyHref({ id: "a1", slug: "general-dentistry" })).toBe("/specialties/general-dentistry");
    expect(specialtyHref({ id: "a1", slug: "" })).toBe("/doctors?specialtyId=a1");
  });
});
