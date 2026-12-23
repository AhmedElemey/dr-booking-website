import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/i18n/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/i18n/navigation")>()),
  usePathname: () => "/account/appointments",
}));

import type { Appointment } from "@/lib/api/types";
import { renderWithIntl, stubApi } from "@/test/render";

import { AppointmentCard, AppointmentsView } from "./appointments-view";

const appointment: Appointment = {
  id: "a1",
  status: "Completed",
  slotId: "s1",
  startsAt: "2099-01-02T09:00:00Z",
  endsAt: "2099-01-02T09:30:00Z",
  startsAtLocal: "2099-01-02T11:00:00+02:00",
  timezone: "Africa/Cairo",
  doctor: { id: "d1", slug: "sara-hassan", name: "Dr. Sara Hassan" },
  clinic: { id: "c1", name: "Clinic", address: "12 Road 9", phone: "+20225550100" },
  followUpDays: 14,
  followUpOn: "2099-01-16",
};

function card(
  overrides: Partial<Appointment>,
  features = { followUpVisits: true },
  clinicFeatures: { followUpVisits?: boolean } = {},
) {
  return (
    <AppointmentCard
      appointment={{ ...appointment, ...overrides }}
      future={false}
      selfService
      features={features}
      clinicFeatures={clinicFeatures}
      onChanged={() => {}}
    />
  );
}

describe("F4.5 the follow-up date on a visit", () => {
  it("shows the interval and the date on a visit the doctor asked to see again", () => {
    renderWithIntl(card({}));

    const line = screen.getByTestId("follow-up");
    expect(line.textContent).toContain("Follow-up");
    expect(line.textContent).toContain("Back after 14 days");
    // The clinic-local date, in the page's language.
    expect(line.textContent).toContain("Friday, 16 January 2099");
    expect(screen.getByText("Book the follow-up")).toBeTruthy();
  });

  it("shows nothing on a visit with no follow-up", () => {
    renderWithIntl(card({ followUpDays: null, followUpOn: null }));

    expect(screen.queryByTestId("follow-up")).toBeNull();
  });

  it("shows nothing while the switch is off, even when the date is there", () => {
    renderWithIntl(card({}, { followUpVisits: false }));

    expect(screen.queryByTestId("follow-up")).toBeNull();
    expect(screen.queryByText("Follow-up")).toBeNull();
  });

  // B18: the deployment-wide switch is the default, but the clinic's own switch decides for a visit.
  it("shows the follow-up on a past visit with the deployment switch off and the clinic's switch on", () => {
    renderWithIntl(card({ status: "Completed" }, { followUpVisits: false }, { followUpVisits: true }));

    expect(screen.getByTestId("follow-up").textContent).toContain("Friday, 16 January 2099");
  });

  it("hides the follow-up when the clinic's switch is off, even with the deployment switch on", () => {
    renderWithIntl(card({}, { followUpVisits: true }, { followUpVisits: false }));

    expect(screen.queryByTestId("follow-up")).toBeNull();
  });

  it("carries the clinic's switch down to the cards on the page", async () => {
    stubApi({
      "GET /api/me": () =>
        Response.json({ id: "u1", phone: "+201012345678", fullName: "Ahmed", role: "Patient" }),
      "GET /api/appointments": (url: string) =>
        Response.json({ items: url.includes("scope=upcoming") ? [] : [appointment], page: 1, pageSize: 50, totalCount: 1 }),
    });
    renderWithIntl(
      <AppointmentsView features={{ followUpVisits: false }} clinicFeatures={{ followUpVisits: true }} />,
    );

    // The past tab is where the follow-up on a finished visit is read.
    fireEvent.click(await screen.findByRole("tab", { name: "Past" }));
    expect((await screen.findByTestId("follow-up")).textContent).toContain("Friday, 16 January 2099");
  });

  it("shows the cancelled state, not a follow-up date, on a cancelled visit", () => {
    renderWithIntl(card({ status: "Cancelled", cancelledBy: "Patient" }));

    expect(screen.queryByTestId("follow-up")).toBeNull();
    expect(screen.getAllByText(/Cancelled/).length).toBeGreaterThan(0);
  });
});
