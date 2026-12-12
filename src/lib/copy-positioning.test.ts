import { describe, expect, it } from "vitest";

import ar from "../../messages/ar.json";
import en from "../../messages/en.json";

/**
 * QA DEF-05: the Arabic site still sold dentistry only while the app says
 * "ابحث عن طبيب واحجز في دقائق". The platform is for doctors and their
 * specialties, so the marketing copy must not narrow it back to dentists.
 */
function strings(value: unknown, path = ""): Array<[string, string]> {
  if (typeof value === "string") return [[path, value]];
  if (value && typeof value === "object") {
    return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
      strings(child, path ? `${path}.${key}` : key),
    );
  }
  return [];
}

// Dental-only wording that would narrow the platform back to dentists. "التقويم" is left out on purpose: it also
// means "add to calendar" in the appointment copy.
const DENTAL = /أسنان|أطباء الأسنان|ابتسام|علاج الجذور|dentist|dental|smile|braces|root canal/i;

describe("the marketing copy sells doctors, not only dentists", () => {
  it.each([
    ["ar", ar],
    ["en", en],
  ])("%s has no dentist-only wording left", (locale, messages) => {
    const offenders = strings(messages).filter(([, text]) => DENTAL.test(text));
    expect(offenders, `${locale} still says: ${offenders.map(([k]) => k).join(", ")}`).toEqual([]);
  });

  it("the hero and the tagline name a doctor, the same as the app", () => {
    const arHome = ar.Home as Record<string, string>;
    const enHome = en.Home as Record<string, string>;
    expect(arHome.heroTitle).toContain("طبيب");
    expect((ar.Footer as Record<string, string>).tagline).toContain("طبيب");
    expect(enHome.heroTitle.toLowerCase()).toContain("doctor");
    expect((en.Footer as Record<string, string>).tagline.toLowerCase()).toContain("doctor");
  });
});
