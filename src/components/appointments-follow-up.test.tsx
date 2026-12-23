import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/i18n/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/i18n/navigation")>()),
  usePathname: () => "/account/appointments",
}));

import type { Appointment } from "@/lib/api/types";
import { renderWithIntl } from "@/test/render";

import { AppointmentCard } from "./appointments-view";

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

function card(overrides: Partial<Appointment>, features = { followUpVisits: true }) {
  return (
    <AppointmentCard
      appointment={{ ...appointment, ...overrides }}
      future={false}
      selfService
      features={features}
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

  it("shows the cancelled state, not a follow-up date, on a cancelled visit", () => {
    renderWithIntl(card({ status: "Cancelled", cancelledBy: "Patient" }));

    expect(screen.queryByTestId("follow-up")).toBeNull();
    expect(screen.getAllByText(/Cancelled/).length).toBeGreaterThan(0);
  });
});
