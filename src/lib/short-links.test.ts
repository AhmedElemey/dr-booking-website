import { existsSync } from "node:fs";
import path from "node:path";

import { beforeAll, beforeEach, describe, expect, it } from "vitest";

import { GET as clinicLink } from "@/app/c/[slug]/route";
import { GET as doctorLink } from "@/app/d/[slug]/route";
import { resetMockState } from "@/lib/api/mock/backend";
import { resetFeaturesCache } from "@/lib/features";
import { preferredLocale, shortLinkTarget } from "@/lib/short-links";

// The printed links are the website's own URLs, so the visitor's language and the slug lookup both have to work
// without a signed-in session: the demo fixtures stand in for the API (`MOCK_API=1`), exactly as they do in dev.
beforeAll(() => {
  process.env.MOCK_API = "1";
});

beforeEach(() => {
  resetMockState();
  resetFeaturesCache();
  delete process.env.MOCK_FEATURES;
});

function printedLink(kind: "clinic" | "doctor", slug: string, headers: Record<string, string> = {}) {
  const request = new Request(`https://drbooking.example/${kind === "clinic" ? "c" : "d"}/${slug}`, {
    headers,
  });
  const handler = kind === "clinic" ? clinicLink : doctorLink;
  return handler(request, { params: Promise.resolve({ slug }) });
}

describe("a printed short link", () => {
  it("lands on the clinic's page in Arabic by default", async () => {
    const response = await printedLink("clinic", "moonlight");

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/ar/clinics/moonlight");
  });

  it("keeps the language the visitor reads the site in", async () => {
    const english = await printedLink("clinic", "moonlight", { "accept-language": "en-GB,en;q=0.9" });
    const chosen = await printedLink("clinic", "moonlight", {
      "accept-language": "ar-EG",
      cookie: "NEXT_LOCALE=en",
    });

    expect(english.headers.get("location")).toBe("/en/clinics/moonlight");
    // What the visitor picked last time wins over what the browser asks for.
    expect(chosen.headers.get("location")).toBe("/en/clinics/moonlight");
  });

  it("lands on the doctor's page", async () => {
    const response = await printedLink("doctor", "sara-hassan");

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/ar/doctors/sara-hassan");
  });

  it("is a 404 for a slug that does not exist, never a redirect home", async () => {
    const clinic = await printedLink("clinic", "nowhere");
    const doctor = await printedLink("doctor", "nowhere");

    expect(clinic.status).toBe(404);
    expect(clinic.headers.get("location")).toBeNull();
    expect(doctor.status).toBe(404);
    expect(doctor.headers.get("location")).toBeNull();
    // A code on a wall gets a page that says so, in both languages, not a blank screen.
    const body = await clinic.text();
    expect(body).toContain("لم يعد يعمل");
    expect(body).toContain("This link no longer works");
  });

  it("opens in Arabic while the English switch is off, whatever the browser asks for", async () => {
    process.env.MOCK_FEATURES = JSON.stringify({ englishLanguage: false });
    resetFeaturesCache();

    const response = await printedLink("clinic", "moonlight", { "accept-language": "en-GB" });

    // The proxy sends every /en request back to /ar while English is off, so the printed link does not take that hop.
    expect(response.headers.get("location")).toBe("/ar/clinics/moonlight");
  });

  it("lands on a page the website actually serves", async () => {
    // The bug this route exists to fix: a link is only as good as the page behind it, so the target of each printed
    // link is the app route that answers it.
    const target = shortLinkTarget("clinic", "moonlight", "ar");
    const page = target.replace(/^\/ar/, "").replace("/moonlight", "/[slug]");

    expect(page).toBe("/clinics/[slug]");
    expect(existsSync(path.join(process.cwd(), "src/app/[locale]/clinics/[slug]/page.tsx"))).toBe(true);
    expect(existsSync(path.join(process.cwd(), "src/app/[locale]/doctors/[slug]/page.tsx"))).toBe(true);
  });
});

describe("the language a printed link opens in", () => {
  it("follows the visitor's saved choice, then the browser, then Arabic", () => {
    expect(preferredLocale("en", "ar-EG")).toBe("en");
    expect(preferredLocale(undefined, "en-US,en;q=0.9")).toBe("en");
    expect(preferredLocale(undefined, "ar-EG,ar;q=0.9")).toBe("ar");
    expect(preferredLocale(undefined, "fr-FR,fr;q=0.9")).toBe("ar");
    expect(preferredLocale(null, null)).toBe("ar");
    // English off: Arabic, whatever the visitor saved or the browser asks for.
    expect(preferredLocale("en", "en-US", false)).toBe("ar");
    // A cookie holding something that is not a language the site serves is not a choice.
    expect(preferredLocale("de", "en")).toBe("en");
  });

  it("builds the page the backend's short link points at", () => {
    expect(shortLinkTarget("clinic", "moonlight", "ar")).toBe("/ar/clinics/moonlight");
    expect(shortLinkTarget("doctor", "sara-hassan", "en")).toBe("/en/doctors/sara-hassan");
    expect(shortLinkTarget("clinic", "a b", "ar")).toBe("/ar/clinics/a%20b");
  });
});
