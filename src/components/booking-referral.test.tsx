import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { DoctorProfile } from "@/lib/api/types";
import { renderWithIntl, stubApi } from "@/test/render";

import { BookingFlow } from "./booking-flow";

// F10: «عرفتنا منين» on the booking page. Optional, absent while the clinic's switch is off, and sent as the
// backend's own code so the report counts it.
const doctor: DoctorProfile = {
  id: "d1",
  slug: "sara-hassan",
  name: "Dr. Sara Hassan",
  photoUrl: null,
  specialty: { id: "s1", slug: "general-dentistry", name: "General Dentistry" },
  clinic: {
    id: "c1",
    slug: "moonlight",
    name: "Moonlight Dental Center",
    city: "Cairo",
    address: "12 Road 9, Maadi",
    phone: "+20225550100",
    timezone: "Africa/Cairo",
  },
  bio: null,
  services: [{ id: "sv1", name: "Check-up", durationMinutes: 30, priceEgp: 300 }],
};

const slots = {
  doctorId: "d1",
  timezone: "Africa/Cairo",
  days: [
    {
      date: "2026-11-02",
      slots: [
        { id: "s1", startsAt: "2026-11-02T07:00:00Z", endsAt: "2026-11-02T07:30:00Z", local: "09:00" },
      ],
    },
  ],
};

const patient = { id: "u1", phone: "+201012345678", fullName: "Ahmed", role: "Patient", preferredLanguage: "en" };

const appointment = {
  id: "a1",
  status: "Confirmed",
  slotId: "s1",
  startsAt: "2026-11-02T07:00:00Z",
  endsAt: "2026-11-02T07:30:00Z",
  startsAtLocal: "2026-11-02T09:00:00",
  timezone: "Africa/Cairo",
  doctor: { id: "d1", slug: "sara-hassan", name: "Dr. Sara Hassan" },
  clinic: { id: "c1", slug: "moonlight", name: "Moonlight Dental Center", address: "12 Road 9, Maadi", phone: "+20225550100" },
};

/** Lands straight on the confirm step with a draft, the way a language switch would. */
function startAtConfirm() {
  window.sessionStorage.setItem(
    "dr-booking-draft",
    JSON.stringify({
      slug: doctor.slug,
      picked: { slot: slots.days[0].slots[0], date: "2026-11-02" },
      serviceId: "",
      note: "",
      fullName: "Ahmed",
      step: "confirm",
      savedAt: Date.now(),
    }),
  );
}

function stubBooking() {
  return stubApi({
    "GET /api/doctors/sara-hassan/slots": () => Response.json(slots),
    "GET /api/me": () => Response.json(patient),
    "POST /api/appointments": () => Response.json(appointment, { status: 201 }),
  });
}

describe("the referral question at booking", () => {
  it("is not on the page while the switch is off", async () => {
    startAtConfirm();
    stubBooking();
    renderWithIntl(<BookingFlow doctor={doctor} features={{}} />);

    expect(await screen.findByRole("button", { name: "Confirm booking" })).toBeTruthy();
    expect(screen.queryByLabelText("How did you hear about us?")).toBeNull();
  });

  it("is optional, and the code the patient picks is what travels", async () => {
    startAtConfirm();
    const calls = stubBooking();
    renderWithIntl(<BookingFlow doctor={doctor} features={{ referralSource: true }} />);

    const question = await screen.findByLabelText("How did you hear about us?");
    // Skipping is the default, so a patient who ignores it books exactly as before.
    expect((question as HTMLSelectElement).value).toBe("");

    fireEvent.change(question, { target: { value: "instagram" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm booking" }));

    await waitFor(() => expect(calls.some((c) => c.key === "POST /api/appointments")).toBe(true));
    const posted = calls.find((c) => c.key === "POST /api/appointments")!;
    expect(JSON.parse(String(posted.init.body))).toMatchObject({ referralSource: "instagram" });
    window.sessionStorage.clear();
  });
});
