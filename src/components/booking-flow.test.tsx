import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { DoctorProfile } from "@/lib/api/types";
import { problem, renderWithIntl, stubApi } from "@/test/render";

import { BookingFlow } from "./booking-flow";

const doctor: DoctorProfile = {
  id: "d1",
  slug: "sara-hassan",
  name: "Dr. Sara Hassan",
  photoUrl: null,
  specialty: { id: "s1", slug: "general-dentistry", name: "General Dentistry" },
  clinic: {
    id: "c1", slug: "moonlight",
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
      slots: [{ id: "s1", startsAt: "2026-11-02T07:00:00Z", endsAt: "2026-11-02T07:30:00Z", local: "09:00" }],
    },
  ],
};

const patient = { id: "u1", phone: "+201012345678", fullName: "Ahmed", role: "Patient", preferredLanguage: "ar" };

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

async function pickFirstSlot() {
  fireEvent.click(await screen.findByRole("button", { name: /^0?9:00\s?am$/i }));
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
}

describe("BookingFlow", () => {
  it("comes back to the confirm step with the picked slot after a remount, such as a language switch", async () => {
    const picked = { slot: slots.days[0].slots[0], date: "2026-11-02" };
    window.sessionStorage.setItem(
      "dr-booking-draft",
      JSON.stringify({
        slug: doctor.slug,
        picked,
        serviceId: "",
        note: "",
        fullName: "Ahmed",
        step: "confirm",
        savedAt: Date.now(),
      }),
    );
    stubApi({
      "GET /api/doctors/sara-hassan/slots": () => Response.json(slots),
      "GET /api/me": () => Response.json(patient),
    });
    renderWithIntl(<BookingFlow doctor={doctor} />);

    expect(await screen.findByRole("button", { name: "Confirm booking" })).toBeTruthy();
    expect(screen.getByDisplayValue("Ahmed")).toBeTruthy();
    window.sessionStorage.clear();
  });

  it("ignores a draft left for another doctor", async () => {
    window.sessionStorage.setItem(
      "dr-booking-draft",
      JSON.stringify({
        slug: "someone-else",
        picked: { slot: slots.days[0].slots[0], date: "2026-11-02" },
        serviceId: "",
        note: "",
        fullName: "Ahmed",
        step: "confirm",
        savedAt: Date.now(),
      }),
    );
    stubApi({
      "GET /api/doctors/sara-hassan/slots": () => Response.json(slots),
      "GET /api/me": () => problem("UNAUTHORIZED", 401),
    });
    renderWithIntl(<BookingFlow doctor={doctor} />);

    expect(await screen.findByRole("button", { name: /^0?9:00\s?am$/i })).toBeTruthy();
    window.sessionStorage.clear();
  });


  it("sends a guest to phone verification after picking a slot", async () => {
    stubApi({
      "GET /api/doctors/sara-hassan/slots": () => Response.json(slots),
      "GET /api/me": () => problem("UNAUTHORIZED", 401),
    });
    renderWithIntl(<BookingFlow doctor={doctor} />);

    await pickFirstSlot();

    expect(await screen.findByText("Verify your phone number", { selector: "h2" })).toBeTruthy();
    expect(screen.getByLabelText("Mobile number")).toBeTruthy();
  });

  it("scrolls to the first field of the step it moves to", async () => {
    stubApi({
      "GET /api/doctors/sara-hassan/slots": () => Response.json(slots),
      "GET /api/me": () => problem("UNAUTHORIZED", 401),
    });
    const scrolled: Element[] = [];
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function scrollIntoView(this: Element) {
      scrolled.push(this);
    };
    try {
      renderWithIntl(<BookingFlow doctor={doctor} />);
      // Nothing moves while the first step is on screen: the patient is already at its top.
      expect(await screen.findByRole("button", { name: /^0?9:00\s?am$/i })).toBeTruthy();
      expect(scrolled).toHaveLength(0);

      await pickFirstSlot();

      // The verify step opens on its first field, not at the bottom of the slot step it replaced.
      expect(await screen.findByLabelText("Mobile number")).toBeTruthy();
      await waitFor(() => expect(scrolled.map((element) => element.id)).toContain("login-phone"));
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });

  it("books straight away for a signed-in patient and shows the confirmation", async () => {
    const calls = stubApi({
      "GET /api/doctors/sara-hassan/slots": () => Response.json(slots),
      "GET /api/me": () => Response.json(patient),
      "POST /api/appointments": () => Response.json(appointment, { status: 201 }),
    });
    renderWithIntl(<BookingFlow doctor={doctor} />);

    await pickFirstSlot();
    fireEvent.click(await screen.findByRole("button", { name: "Confirm booking" }));

    expect(await screen.findByText("Your appointment is confirmed")).toBeTruthy();
    const booking = calls.find((c) => c.key === "POST /api/appointments")!;
    expect(JSON.parse(booking.init.body as string)).toEqual({ slotId: "s1" });
    // Name is unchanged, so no profile update is sent.
    expect(calls.some((c) => c.key === "PUT /api/me")).toBe(false);
    expect(screen.getByText(/Pay at the clinic/)).toBeTruthy();
  });

  it("caps the name at 200 characters and explains it instead of the API's generic error", async () => {
    stubApi({
      "GET /api/doctors/sara-hassan/slots": () => Response.json(slots),
      "GET /api/me": () => Response.json(patient),
    });
    renderWithIntl(<BookingFlow doctor={doctor} />);

    await pickFirstSlot();
    const name = await screen.findByLabelText("Your full name");
    expect(name.getAttribute("maxlength")).toBe("200");
    fireEvent.change(name, { target: { value: "ا".repeat(250) } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm booking" }));

    expect((await screen.findByRole("alert")).textContent).toContain("too long");
  });

  it("refuses a name that is only digits before writing it to the account or booking", async () => {
    const calls = stubApi({
      "GET /api/doctors/sara-hassan/slots": () => Response.json(slots),
      "GET /api/me": () => Response.json(patient),
    });
    renderWithIntl(<BookingFlow doctor={doctor} />);

    await pickFirstSlot();
    fireEvent.change(await screen.findByLabelText("Your full name"), { target: { value: "١٢٣٤٥٦" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm booking" }));

    expect((await screen.findByRole("alert")).textContent).toBe("A name can't be only numbers.");
    // Nothing went out: the name is not written to the account and no booking is made.
    expect(calls.some((c) => c.key === "PUT /api/me")).toBe(false);
    expect(calls.some((c) => c.key === "POST /api/appointments")).toBe(false);
  });

  it("says where the price is on the confirmation when the doctor hides his prices", async () => {
    // A doctor who hides his own prices: the API leaves the fee and the service prices out.
    const hiddenPrices: DoctorProfile = {
      ...doctor,
      services: [{ id: "sv1", name: "Check-up", durationMinutes: 30, priceEgp: null }],
    };
    stubApi({
      "GET /api/doctors/sara-hassan/slots": () => Response.json(slots),
      "GET /api/me": () => Response.json(patient),
      // The appointment the API returns still carries the amount, which is what leaked on the success screen.
      "POST /api/appointments": () =>
        Response.json({ ...appointment, priceEgp: 300, discountEgp: 0, totalEgp: 300 }, { status: 201 }),
    });
    renderWithIntl(<BookingFlow doctor={hiddenPrices} features={{ publicPrices: true }} />);

    await pickFirstSlot();
    fireEvent.click(await screen.findByRole("button", { name: "Confirm booking" }));

    expect(await screen.findByText("Your appointment is confirmed")).toBeTruthy();
    expect(screen.getByText("Price at the clinic")).toBeTruthy();
    // Neither the price nor the total is on the screen.
    expect(screen.queryByText("Price", { selector: "span" })).toBeNull();
    expect(screen.queryByText("Total")).toBeNull();
    expect(screen.queryByText(/300/)).toBeNull();
  });

  it("explains a refusal for a missing name and writes the name to the account on the retry", async () => {
    let bookings = 0;
    const calls = stubApi({
      "GET /api/doctors/sara-hassan/slots": () => Response.json(slots),
      "GET /api/me": () => Response.json(patient),
      "PUT /api/me": () => Response.json(patient),
      // The server has no name for the account even though the form does, so the first attempt is refused.
      "POST /api/appointments": () => {
        bookings++;
        return bookings === 1
          ? problem("PATIENT_NAME_REQUIRED", 400)
          : Response.json(appointment, { status: 201 });
      },
    });
    renderWithIntl(<BookingFlow doctor={doctor} />);

    await pickFirstSlot();
    fireEvent.click(await screen.findByRole("button", { name: "Confirm booking" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Enter your name before confirming the booking.",
    );
    // The patient stays on the step whose name field fixes it.
    expect(screen.getByRole("button", { name: "Confirm booking" })).toBeTruthy();

    // The name is unchanged, so without the refusal's flag no write would go out and the retry would fail again.
    fireEvent.click(screen.getByRole("button", { name: "Confirm booking" }));

    expect(await screen.findByText("Your appointment is confirmed")).toBeTruthy();
    const keys = calls.map((c) => c.key);
    expect(keys.filter((k) => k === "PUT /api/me")).toHaveLength(1);
    expect(keys.lastIndexOf("PUT /api/me")).toBeLessThan(keys.lastIndexOf("POST /api/appointments"));
  });

  it("tells the patient a Pending booking was received and awaits clinic confirmation", async () => {
    stubApi({
      "GET /api/doctors/sara-hassan/slots": () => Response.json(slots),
      "GET /api/me": () => Response.json(patient),
      "POST /api/appointments": () => Response.json({ ...appointment, status: "Pending" }, { status: 201 }),
    });
    renderWithIntl(<BookingFlow doctor={doctor} />);

    await pickFirstSlot();
    fireEvent.click(await screen.findByRole("button", { name: "Confirm booking" }));

    expect(await screen.findByText("We received your booking")).toBeTruthy();
    expect(screen.getByText(/awaiting clinic confirmation/)).toBeTruthy();
    expect(screen.queryByText("Your appointment is confirmed")).toBeNull();
  });

  it("returns to the slot picker with a localized error when the slot was just taken", async () => {
    let slotLoads = 0;
    stubApi({
      "GET /api/doctors/sara-hassan/slots": () => {
        slotLoads++;
        return Response.json(slots);
      },
      "GET /api/me": () => Response.json(patient),
      "POST /api/appointments": () => problem("SLOT_TAKEN", 409),
    });
    renderWithIntl(<BookingFlow doctor={doctor} />);

    await pickFirstSlot();
    fireEvent.click(await screen.findByRole("button", { name: "Confirm booking" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("Someone just booked this time. Please pick another one.");
    await waitFor(() => expect(slotLoads).toBe(2));
    expect(await screen.findByRole("button", { name: /^0?9:00\s?am$/i })).toBeTruthy();
  });

  it("returns to the slot picker with a localized error when the slot's time has passed", async () => {
    let slotLoads = 0;
    stubApi({
      "GET /api/doctors/sara-hassan/slots": () => {
        slotLoads++;
        return Response.json(slots);
      },
      "GET /api/me": () => Response.json(patient),
      "POST /api/appointments": () => problem("SLOT_IN_PAST", 409),
    });
    renderWithIntl(<BookingFlow doctor={doctor} />);

    await pickFirstSlot();
    fireEvent.click(await screen.findByRole("button", { name: "Confirm booking" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("This time has already passed. Please pick a later one.");
    await waitFor(() => expect(slotLoads).toBe(2));
    expect(await screen.findByRole("button", { name: /^0?9:00\s?am$/i })).toBeTruthy();
  });

  it("asks new users for their name and saves it before booking", async () => {
    const calls = stubApi({
      "GET /api/doctors/sara-hassan/slots": () => Response.json(slots),
      "GET /api/me": () => Response.json({ ...patient, fullName: null }),
      "PUT /api/me": () => Response.json(patient),
      "POST /api/appointments": () => Response.json(appointment, { status: 201 }),
    });
    renderWithIntl(<BookingFlow doctor={doctor} />);

    await pickFirstSlot();
    fireEvent.click(await screen.findByRole("button", { name: "Confirm booking" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Please enter your full name.");

    fireEvent.change(screen.getByLabelText("Your full name"), { target: { value: "Ahmed" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm booking" }));

    await screen.findByText("Your appointment is confirmed");
    const keys = calls.map((c) => c.key);
    expect(keys.indexOf("PUT /api/me")).toBeLessThan(keys.indexOf("POST /api/appointments"));
  });
});
