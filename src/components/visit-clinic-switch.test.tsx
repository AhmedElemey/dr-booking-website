import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/i18n/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/i18n/navigation")>()),
  usePathname: () => "/account/appointments",
}));

import type { Appointment } from "@/lib/api/types";
import { clinicConfig } from "@/lib/clinic-config";
import { defaultFeatures } from "@/lib/features";
import { problem, renderWithIntl, stubApi } from "@/test/render";

import { AppointmentDetail } from "./appointment-detail";
import { AppointmentsView } from "./appointments-view";

// B18: the follow-up belongs to the visit's own clinic. One site serves many clinics, so there is no "this clinic" to
// ask, and the deployment-wide switch cannot show a clinic's override.
const visit = (id: string, clinicId: string, doctor: string): Appointment => ({
  id,
  status: "Completed",
  slotId: `s-${id}`,
  startsAt: "2025-01-02T09:00:00Z",
  endsAt: "2025-01-02T09:30:00Z",
  startsAtLocal: "2025-01-02T11:00:00+02:00",
  timezone: "Africa/Cairo",
  doctor: { id: `d-${id}`, slug: `doctor-${id}`, name: doctor },
  clinic: { id: clinicId, name: `Clinic ${clinicId}`, address: "12 Road 9", phone: "+20225550100" },
  followUpDays: 14,
  followUpOn: "2025-01-16",
});

const onVisit = visit("a1", "clinic-on", "Dr. On");
const offVisit = visit("a2", "clinic-off", "Dr. Off");

const switches = (url: string) => {
  const clinicId = new URL(url, "http://site.test").searchParams.get("clinicId");
  return Response.json({ features: { ...defaultFeatures(), followUpVisits: clinicId === "clinic-on" } });
};

function stubVisits(past: Appointment[], features: (url: string) => Response = switches) {
  return stubApi({
    "GET /api/me": () =>
      Response.json({ id: "u1", phone: "+201012345678", fullName: "Ahmed", role: "Patient", preferredLanguage: "en" }),
    "GET /api/appointments": (url) =>
      Response.json({ items: url.includes("scope=past") ? past : [], page: 1, pageSize: 50, totalCount: past.length }),
    "GET /api/appointments/a1": () => Response.json(onVisit),
    "GET /api/appointments/a2": () => Response.json(offVisit),
    "GET /api/features": features,
  });
}

const cardOf = (doctor: string) => screen.getByRole("link", { name: doctor }).closest("article")!;
const featureCalls = (calls: { key: string }[]) => calls.filter((c) => c.key === "GET /api/features").length;

describe("the follow-up date follows the visit's own clinic", () => {
  beforeEach(() => {
    // The shipped setup: no pinned clinic, and the platform default off.
    expect(clinicConfig.console.clinicId).toBe("");
    expect(defaultFeatures().followUpVisits).toBe(false);
  });

  it("shows it in the list for the clinic that is on and not for the one that is off", async () => {
    const calls = stubVisits([onVisit, offVisit]);
    renderWithIntl(<AppointmentsView features={defaultFeatures()} />);
    fireEvent.click(await screen.findByRole("tab", { name: "Past" }));

    await waitFor(() => expect(within(cardOf("Dr. On")).getByTestId("follow-up")).toBeTruthy());
    expect(within(cardOf("Dr. On")).getByTestId("follow-up").textContent).toContain("16 January 2025");
    expect(featureCalls(calls)).toBe(2);
    expect(within(cardOf("Dr. Off")).queryByTestId("follow-up")).toBeNull();
  });

  it("hides it for the clinic that is off while the platform default is on", async () => {
    stubVisits([onVisit, offVisit]);
    renderWithIntl(<AppointmentsView features={{ ...defaultFeatures(), followUpVisits: true }} />);
    fireEvent.click(await screen.findByRole("tab", { name: "Past" }));

    await waitFor(() => expect(within(cardOf("Dr. Off")).queryByTestId("follow-up")).toBeNull());
    expect(within(cardOf("Dr. On")).getByTestId("follow-up")).toBeTruthy();
  });

  it("asks each clinic once, and no clinic whose visits have no follow-up", async () => {
    const calls = stubVisits([
      onVisit,
      { ...onVisit, id: "a3" },
      { ...offVisit, followUpDays: null, followUpOn: null },
    ]);
    renderWithIntl(<AppointmentsView features={defaultFeatures()} />);
    fireEvent.click(await screen.findByRole("tab", { name: "Past" }));

    await waitFor(() => expect(screen.getAllByTestId("follow-up")).toHaveLength(2));
    expect(featureCalls(calls)).toBe(1);
  });

  it("keeps the visit and the platform value when the clinic cannot be asked", async () => {
    const calls = stubVisits([onVisit], () => problem("INTERNAL", 500));
    renderWithIntl(<AppointmentsView features={defaultFeatures()} />);
    fireEvent.click(await screen.findByRole("tab", { name: "Past" }));

    await waitFor(() => expect(featureCalls(calls)).toBe(1));
    expect(cardOf("Dr. On")).toBeTruthy();
    expect(screen.queryByTestId("follow-up")).toBeNull();
  });

  it("shows it on the single-visit page of the clinic that is on", async () => {
    stubVisits([]);
    renderWithIntl(<AppointmentDetail id="a1" features={defaultFeatures()} />);

    expect((await screen.findByTestId("follow-up")).textContent).toContain("16 January 2025");
  });

  it("hides it on the single-visit page of the clinic that is off, whatever the platform default says", async () => {
    stubVisits([]);
    renderWithIntl(<AppointmentDetail id="a2" features={{ ...defaultFeatures(), followUpVisits: true }} />);

    expect(await screen.findByRole("link", { name: "Dr. Off" })).toBeTruthy();
    await waitFor(() => expect(screen.queryByTestId("follow-up")).toBeNull());
  });
});
