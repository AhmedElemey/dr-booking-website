import { beforeEach, describe, expect, it } from "vitest";

import type { ClinicPage, DoctorSummary, Paged } from "../types";
import { handleMockRequest, resetMockState } from "./backend";

// Mid-morning Cairo time on a Sunday so the demo data is stable.
const NOW = new Date("2026-11-01T08:00:00Z");

async function call(path: string, lang: "ar" | "en" = "en") {
  return handleMockRequest(path, { headers: { "accept-language": lang } }, NOW);
}

describe("clinic directory", () => {
  beforeEach(() => resetMockState());

  it("lists the regions clinics are grouped by", async () => {
    const en = (await (await call("/regions")).json()) as string[];
    const ar = (await (await call("/regions", "ar")).json()) as string[];

    expect(en).toEqual(["Cairo"]);
    expect(ar).toEqual(["القاهرة"]);
  });

  it("serves one clinic page by its slug", async () => {
    const en = (await (await call("/clinics/moonlight")).json()) as ClinicPage;
    const ar = (await (await call("/clinics/moonlight", "ar")).json()) as ClinicPage;

    expect(en.slug).toBe("moonlight");
    expect(en.region).toBe("Cairo");
    expect(en.phone).toBeTruthy();
    expect(en.doctors).toBe(3);
    expect(ar.name).not.toBe(en.name);
  });

  it("answers 404 for an unknown clinic slug", async () => {
    const res = await call("/clinics/nowhere");

    expect(res.status).toBe(404);
  });

  it("filters the doctor list by clinic slug", async () => {
    const here = (await (await call("/doctors?clinic=moonlight")).json()) as Paged<DoctorSummary>;
    const elsewhere = (await (await call("/doctors?clinic=some-other-clinic")).json()) as Paged<DoctorSummary>;

    expect(here.totalCount).toBe(3);
    expect(here.items.every((d) => d.clinic.slug === "moonlight")).toBe(true);
    expect(elsewhere.totalCount).toBe(0);
  });
});
