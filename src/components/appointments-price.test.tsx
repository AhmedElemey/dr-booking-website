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
  status: "Confirmed",
  slotId: "s1",
  startsAt: "2099-01-02T09:00:00Z",
  endsAt: "2099-01-02T09:30:00Z",
  startsAtLocal: "2099-01-02T11:00:00+02:00",
  timezone: "Africa/Cairo",
  doctor: { id: "d1", slug: "sara-hassan", name: "Dr. Sara Hassan" },
  clinic: { id: "c1", name: "Clinic", address: "12 Road 9", phone: "+20225550100" },
};

function card(overrides: Partial<Appointment>, features = { publicPrices: true }) {
  return (
    <AppointmentCard
      appointment={{ ...appointment, ...overrides }}
      future
      selfService
      features={features}
      onChanged={() => {}}
    />
  );
}

describe("an appointment's price line", () => {
  // The API leaves the amounts out for a doctor who hides his prices, at every status, so the card says where the
  // price is instead of showing nothing (item 15).
  it("says where the price is when the API left the amounts out", () => {
    renderWithIntl(card({ priceEgp: null, discountEgp: null, totalEgp: null, paymentStatus: "Unpaid" }));

    expect(screen.getByText("Price at the clinic")).toBeTruthy();
    expect(screen.queryByText("Price")).toBeNull();
    expect(screen.queryByText("Total")).toBeNull();
  });

  it("keeps the amounts for a doctor who shows his prices", () => {
    renderWithIntl(card({ priceEgp: 300, discountEgp: 0, totalEgp: 300, paymentStatus: "Unpaid" }));

    expect(screen.getByText("Price")).toBeTruthy();
    expect(screen.getByText("Total")).toBeTruthy();
    expect(screen.getAllByText(/300/)).toHaveLength(2);
    expect(screen.queryByText("Price at the clinic")).toBeNull();
  });

  it("shows no price line at all when the clinic does not show prices", () => {
    renderWithIntl(card({ priceEgp: null }, { publicPrices: false }));

    expect(screen.queryByText("Price at the clinic")).toBeNull();
  });
});
