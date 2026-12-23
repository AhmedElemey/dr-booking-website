import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/i18n/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/i18n/navigation")>()),
  usePathname: () => "/appointments/a1",
}));

import type { Appointment } from "@/lib/api/types";

import { AppointmentDetail } from "./appointment-detail";
import { renderWithIntl, stubApi } from "@/test/render";

/** Clinic-local date `offset` days from today: the window the slot picker asks the API for. */
const dateIn = (days: number) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(Date.now() + days * 86_400_000));

/** A booking the clinic has not confirmed yet; its slot is far ahead, so it is still open to changes. */
const pending: Appointment = {
  id: "a1",
  status: "Pending",
  slotId: "s1",
  startsAt: "2099-01-02T09:00:00Z",
  endsAt: "2099-01-02T09:30:00Z",
  startsAtLocal: "2099-01-02T11:00:00+02:00",
  timezone: "Africa/Cairo",
  doctor: { id: "d1", slug: "omar-farouk", name: "Dr. Omar Farouk" },
  clinic: { id: "c1", name: "Clinic", address: "12 Road 9", phone: "+20225550100" },
  mode: "InPerson",
};

const slots = {
  doctorId: "d1",
  timezone: "Africa/Cairo",
  days: [
    {
      date: dateIn(1),
      slots: [
        {
          id: "s9",
          startsAt: `${dateIn(1)}T07:00:00Z`,
          endsAt: `${dateIn(1)}T07:30:00Z`,
          local: "09:00",
        },
      ],
    },
  ],
};

describe("appointment page: changing a booking", () => {
  // B18: the deployment-wide switch is the default; the clinic's own switch decides for the visit.
  it("shows the follow-up the clinic asked for with the deployment switch off", async () => {
    stubApi({
      "GET /api/appointments/a1": () =>
        Response.json({
          ...pending,
          status: "Completed",
          followUpDays: 14,
          followUpOn: "2099-01-16",
        }),
    });
    renderWithIntl(
      <AppointmentDetail
        id="a1"
        features={{ followUpVisits: false }}
        clinicFeatures={{ followUpVisits: true }}
      />,
    );

    expect((await screen.findByTestId("follow-up")).textContent).toContain("Friday, 16 January 2099");
  });

  it("offers cancel and reschedule on a booking the clinic has not confirmed yet", async () => {
    stubApi({ "GET /api/appointments/a1": () => Response.json(pending) });
    renderWithIntl(<AppointmentDetail id="a1" />);

    expect(await screen.findByRole("button", { name: "Cancel appointment" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Reschedule" })).toBeTruthy();
  });

  it("keeps the site's own sentence for a code it knows, whatever the API's detail says", async () => {
    // The app's rule, applied here: a known code keeps the site's wording, so the same refusal
    // reads the same in both clients even when the API sends its own sentence.
    stubApi({
      "GET /api/appointments/a1": () => Response.json(pending),
      "POST /api/appointments/a1/cancel": () =>
        Response.json(
          {
            code: "CANCEL_WINDOW_PASSED",
            status: 409,
            title: "Cancellation window passed",
            detail: "It is too late to change this appointment. Please call the clinic.",
          },
          { status: 409 },
        ),
    });
    renderWithIntl(<AppointmentDetail id="a1" />);

    fireEvent.click(await screen.findByRole("button", { name: "Cancel appointment" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, cancel it" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "It is too late to change this appointment online. Please call the clinic.",
    );
    expect(screen.queryByText(/It is too late to change this appointment\./)).toBeNull();
  });

  it("falls back to the API's text for a code the site does not know", async () => {
    const detail = "The clinic moved this visit to its other branch.";
    stubApi({
      "GET /api/appointments/a1": () => Response.json(pending),
      "POST /api/appointments/a1/cancel": () =>
        Response.json({ code: "BRANCH_MOVED", status: 409, title: "Branch moved", detail }, { status: 409 }),
    });
    renderWithIntl(<AppointmentDetail id="a1" />);

    fireEvent.click(await screen.findByRole("button", { name: "Cancel appointment" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, cancel it" }));

    expect((await screen.findByRole("alert")).textContent).toBe(detail);
  });

  it.each([
    ["VALIDATION_FAILED", 400, "One or more fields are invalid."],
    ["UNEXPECTED_SERVER_CODE", 500, "System.NullReferenceException at Moonlight.Api.Services"],
  ])("never shows the API's text for %s", async (code, status, detail) => {
    // A validation or server detail is technical text, often English .NET wording, so it stays out of the page.
    stubApi({
      "GET /api/appointments/a1": () => Response.json(pending),
      "POST /api/appointments/a1/cancel": () =>
        Response.json({ code, status, title: code, detail }, { status }),
    });
    renderWithIntl(<AppointmentDetail id="a1" />);

    fireEvent.click(await screen.findByRole("button", { name: "Cancel appointment" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, cancel it" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).not.toBe(detail);
    expect(alert.textContent).not.toContain("NullReferenceException");
    expect(alert.textContent).not.toContain("fields are invalid");
  });

  it("moves a pending booking to the slot the patient picks", async () => {
    const calls = stubApi({
      "GET /api/appointments/a1": () => Response.json(pending),
      "GET /api/doctors/omar-farouk/slots": () => Response.json(slots),
      "POST /api/appointments/a1/reschedule": () => Response.json({ ...pending, slotId: "s9" }),
    });
    renderWithIntl(<AppointmentDetail id="a1" />);

    fireEvent.click(await screen.findByRole("button", { name: "Reschedule" }));
    fireEvent.click(await screen.findByRole("button", { name: /^0?9:00\s?am$/i }));
    fireEvent.click(screen.getByRole("button", { name: /Move appointment here/ }));

    // Nothing moves until the patient confirms the swap against the time they have now.
    expect(screen.getByText("Move this appointment?")).toBeTruthy();
    expect(calls.some((c) => c.key === "POST /api/appointments/a1/reschedule")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Yes, move it" }));

    const post = await waitFor(() => {
      const found = calls.find((c) => c.key === "POST /api/appointments/a1/reschedule");
      expect(found).toBeTruthy();
      return found!;
    });
    expect(JSON.parse(post.init.body as string)).toEqual({ slotId: "s9" });
    expect(await screen.findByText("Your appointment was moved.")).toBeTruthy();
  });

  it("offers nothing to change once the visit has passed", async () => {
    stubApi({
      "GET /api/appointments/a1": () =>
        Response.json({
          ...pending,
          status: "Confirmed",
          startsAt: "2020-01-01T09:00:00Z",
          endsAt: "2020-01-01T09:30:00Z",
          startsAtLocal: "2020-01-01T11:00:00+02:00",
        }),
    });
    renderWithIntl(<AppointmentDetail id="a1" />);

    expect(await screen.findByText("Dr. Omar Farouk")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Cancel appointment" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Reschedule" })).toBeNull();
  });
});
