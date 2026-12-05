import { beforeEach, describe, expect, it } from "vitest";

import type { ClinicPage, DoctorSummary, Paged } from "../types";
import { handleMockRequest, resetMockState } from "./backend";

// Mid-morning Cairo time on a Sunday so the demo data is stable.
const NOW = new Date("2026-11-01T08:00:00Z");

async function call(path: string, lang: "ar" | "en" = "en") {
  return handleMockRequest(path, { headers: { "accept-language": lang } }, NOW);
}

const doctors = async (path: string, lang: "ar" | "en" = "en") =>
  (await (await call(path, lang)).json()) as Paged<DoctorSummary>;

describe("clinic directory", () => {
  beforeEach(() => resetMockState());

  it("lists the regions and cities the clinics are in", async () => {
    const regions = (await (await call("/regions")).json()) as string[];
    const cities = (await (await call("/cities")).json()) as string[];

    expect(regions).toEqual(["Cairo", "Giza"]);
    expect(cities).toHaveLength(2);
    expect(cities).toContain("Cairo");
  });

  it("serves one clinic page by its slug, with its own logo and cover", async () => {
    const en = (await (await call("/clinics/moonlight")).json()) as ClinicPage;
    const ar = (await (await call("/clinics/moonlight", "ar")).json()) as ClinicPage;

    expect(en.slug).toBe("moonlight");
    expect(en.region).toBe("Cairo");
    expect(en.phone).toBeTruthy();
    expect(en.doctors).toBe(3);
    expect(en.logoUrl).toBe("/demo/clinic-logo.svg");
    expect(en.coverImageUrl).toBe("/demo/clinic-cover.svg");
    expect(ar.name).not.toBe(en.name);
  });

  it("gives the second clinic its own region and doctors", async () => {
    const giza = (await (await call("/clinics/nile-dental")).json()) as ClinicPage;

    expect(giza.region).toBe("Giza");
    expect(giza.doctors).toBe(1);
    expect(giza.logoUrl).toBe("/demo/clinic-logo-nile.svg");
  });

  it("answers 404 for an unknown clinic slug", async () => {
    const res = await call("/clinics/nowhere");

    expect(res.status).toBe(404);
  });

  it("filters the doctor list by clinic slug", async () => {
    const here = await doctors("/doctors?clinic=moonlight");
    const giza = await doctors("/doctors?clinic=nile-dental");
    const elsewhere = await doctors("/doctors?clinic=some-other-clinic");

    expect(here.totalCount).toBe(3);
    expect(here.items.every((d) => d.clinic.slug === "moonlight")).toBe(true);
    expect(giza.items.map((d) => d.slug)).toEqual(["hala-nabil"]);
    expect(elsewhere.totalCount).toBe(0);
  });

  it("filters the doctor list by region, in either language", async () => {
    const cairo = await doctors("/doctors?region=Cairo");
    const giza = await doctors("/doctors?region=Giza");
    const arabic = await doctors("/doctors?region=القاهرة", "ar");
    const empty = await doctors("/doctors?region=Alexandria");

    expect(cairo.totalCount).toBe(3);
    expect(giza.items.map((d) => d.clinic.slug)).toEqual(["nile-dental"]);
    expect(arabic.totalCount).toBe(3);
    expect(empty.totalCount).toBe(0);
  });
});
