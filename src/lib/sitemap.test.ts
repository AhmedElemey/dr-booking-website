import { afterEach, beforeEach, describe, expect, it } from "vitest";

import sitemap from "@/app/sitemap";

import { resetMockState } from "./api/mock/backend";
import { resetFeaturesCache } from "./features";

const env = { mock: process.env.MOCK_API, features: process.env.MOCK_FEATURES };

beforeEach(() => {
  process.env.MOCK_API = "1";
  resetFeaturesCache();
  resetMockState();
});
afterEach(() => {
  for (const [key, value] of [
    ["MOCK_API", env.mock],
    ["MOCK_FEATURES", env.features],
  ] as const) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("sitemap", () => {
  it("lists both languages with hreflang alternates by default", async () => {
    const entries = await sitemap();
    expect(entries.some((e) => e.url.includes("/en/doctors"))).toBe(true);
    expect(entries.some((e) => e.url.includes("/ar/doctors/"))).toBe(true);
    expect(Object.keys(entries[0].alternates?.languages ?? {})).toEqual(["ar", "en", "x-default"]);
  });

  it("drops English URLs and hreflang when the English language is off", async () => {
    process.env.MOCK_FEATURES = '{"englishLanguage":false}';
    const entries = await sitemap();
    expect(entries.length).toBeGreaterThan(0);
    // Check the path segment, not a substring: a real slug such as /specialties/endodontics starts with "en".
    expect(entries.some((e) => new URL(e.url).pathname.startsWith("/en/"))).toBe(false);
    for (const entry of entries) {
      expect(Object.keys(entry.alternates?.languages ?? {})).toEqual(["ar", "x-default"]);
    }
  });

  it("lists the specialty and governorate pages that have a doctor, and leaves the empty ones out", async () => {
    const paths = (await sitemap()).map((e) => new URL(e.url).pathname);

    // The mock has four doctors, so some specialties are covered and most are not; only the covered ones are listed.
    const specialties = paths.filter((path) => path.startsWith("/ar/specialties/"));
    expect(specialties.length).toBeGreaterThan(0);
    expect(specialties.length).toBeLessThan(16);

    // A governorate with no doctor in it is not offered to the index at all.
    for (const path of paths.filter((one) => one.startsWith("/ar/regions/"))) {
      expect(path).toMatch(/^\/ar\/regions\/[a-z-]+$/);
    }
  });

  it("lists only landing, contact and legal pages when the website feature is off", async () => {
    process.env.MOCK_FEATURES = '{"website":false}';
    const paths = (await sitemap()).map((e) => new URL(e.url).pathname);
    expect(paths.some((p) => p.includes("/doctors"))).toBe(false);
    expect(paths).toContain("/ar/contact");
    expect(paths).toContain("/ar/terms");
    expect(paths).toContain("/ar/privacy");
  });
});

describe("the sitemap's specialty and governorate pages", () => {
  it("lists a page per specialty slug and per governorate code, in both languages", async () => {
    const entries = await sitemap();
    const urls = entries.map((e) => e.url);

    expect(urls.some((url) => url.includes("/ar/specialties/general-dentistry"))).toBe(true);
    expect(urls.some((url) => url.includes("/en/specialties/general-dentistry"))).toBe(true);
    expect(urls.some((url) => url.includes("/ar/regions/cairo"))).toBe(true);
    expect(urls.some((url) => url.includes("/en/regions/cairo"))).toBe(true);
    const specialty = entries.find((e) => e.url.endsWith("/ar/specialties/general-dentistry"));
    expect(Object.keys(specialty?.alternates?.languages ?? {})).toEqual(["ar", "en", "x-default"]);
  });
});

describe("the footer's area links", () => {
  it("lists governorates that have a doctor, each with a code, and never throws", async () => {
    const { areasWithDoctors } = await import("./seo-links");
    const areas = await areasWithDoctors("ar");
    expect(areas.length).toBeGreaterThan(0);
    for (const area of areas) expect(area.code).toMatch(/^[a-z-]+$/);
  });
});

describe("a failing lookup never takes the footer down", () => {
  it("gives no area links when every search fails, and the footer still renders", async () => {
    const { vi } = await import("vitest");
    const server = await import("./api/server");
    const spy = vi.spyOn(server, "searchDoctors").mockRejectedValue(new Error("backend asleep"));
    try {
      const { areasWithDoctors } = await import("./seo-links");
      expect(await areasWithDoctors("ar")).toEqual([]);
      // Strict mode (what the cache uses) throws instead, so a half-empty list is never stored.
      await expect(areasWithDoctors("ar", true)).rejects.toThrow();
    } finally {
      spy.mockRestore();
    }
  });
});
