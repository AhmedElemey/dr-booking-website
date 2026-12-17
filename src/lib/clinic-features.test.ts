import { beforeEach, describe, expect, it, vi } from "vitest";

// The server helper goes through plain fetch; the in-memory mock backend would answer instead.
vi.mock("./api/config", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./api/config")>()),
  isMockApi: () => false,
}));

import { defaultFeatures, getClinicFeatures, resetClinicFeaturesCache, resetFeaturesCache } from "./features";

const body = (patientRecords: boolean) => ({
  features: { ...defaultFeatures(), patientRecords },
  source: "defaults",
});

function stubFetch(answer: (url: string) => unknown) {
  const urls: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      urls.push(url);
      return Response.json(answer(url));
    }),
  );
  return urls;
}

describe("getClinicFeatures", () => {
  beforeEach(() => {
    resetClinicFeaturesCache();
    resetFeaturesCache();
    vi.unstubAllGlobals();
  });

  // The bug this covers: a clinic override cannot be read from the deployment-wide answer, so a
  // screen tied to one clinic has to ask for that clinic. Platform off, clinic on, patient sees it.
  it("asks for the clinic and returns its override while the platform answer has the key off", async () => {
    const urls = stubFetch((url) => body(url.includes("clinicId=c1")));
    const platform = await getClinicFeatures(undefined);
    expect(platform.patientRecords).toBe(false);
    const clinic = await getClinicFeatures("c1");
    expect(clinic.patientRecords).toBe(true);
    expect(urls[urls.length - 1]).toContain("clinicId=c1");
  });

  it("falls back to the deployment answer when the clinic request fails", async () => {
    stubFetch(() => {
      throw new Error("offline");
    });
    const clinic = await getClinicFeatures("c-missing");
    expect(clinic.patientRecords).toBe(defaultFeatures().patientRecords);
  });
});
