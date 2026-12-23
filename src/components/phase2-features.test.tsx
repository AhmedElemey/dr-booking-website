import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/i18n/navigation", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/i18n/navigation")>()),
  usePathname: () => "/account/appointments",
}));

import { PHASE2_FEATURE_KEYS } from "@/lib/clinic-config";
import { defaultFeatures, type Features } from "@/lib/features";
import type { Appointment, DoctorProfile, DoctorSummary } from "@/lib/api/types";
import { addDays, todayInZone } from "@/lib/datetime";
import { problem, renderWithIntl, stubApi } from "@/test/render";

import { AccountNav } from "./account-nav";
import { AppointmentsView } from "./appointments-view";
import { BookingFlow } from "./booking-flow";
import { DoctorCard } from "./doctor-card";
import { OfferCard } from "./offer-card";
import { ReviewsList } from "./reviews-list";
import { RecordsView } from "./records-view";
import { WaitingListView } from "./waiting-list-view";
import { SettingsView } from "./settings-view";
import { SlotPicker } from "./slot-picker";
import { VideoJoin } from "./video-join";

const allOn = (): Features => ({
  ...defaultFeatures(),
  ...Object.fromEntries(PHASE2_FEATURE_KEYS.map((k) => [k, true])),
});
const allOff = (): Features => defaultFeatures();

/** Clinic-local date `offset` days from today (the picker's window starts today in Cairo). */
const iso = (offset: number) => addDays(todayInZone("Africa/Cairo"), offset);

const patient = { id: "u1", phone: "+201012345678", fullName: "Ahmed", role: "Patient", preferredLanguage: "en" };

// --- doctor cards -----------------------------------------------------------------------------

const doctor: DoctorSummary = {
  id: "d1",
  slug: "omar-farouk",
  name: "Dr. Omar Farouk",
  photoUrl: null,
  specialty: { id: "s1", slug: "orthodontics", name: "Orthodontics" },
  clinic: { id: "c1", slug: "moonlight", name: "Clinic", city: "Cairo" },
  rating: { average: 4.5, count: 12 },
  offersVideo: true,
  insuranceProviders: [{ id: "p1", name: "Nile Medical Insurance" }],
};

describe("doctor cards", () => {
  // The list mixes doctors from different clinics, so the card reads the doctor's own answer: the API
  // leaves these fields out when the clinic has the switch off, which is what the card follows.
  it("shows the stars, the video badge and the insurers the API returned", () => {
    renderWithIntl(<DoctorCard doctor={doctor} />);
    expect(screen.getByLabelText("Rated 4.5 out of 5 by 12 patients")).toBeTruthy();
    expect(screen.getByText("Video visit")).toBeTruthy();
    expect(screen.getByText("Accepts: Nile Medical Insurance")).toBeTruthy();
  });

  it("shows nothing the API left out for a clinic with the switches off", () => {
    renderWithIntl(
      <DoctorCard doctor={{ ...doctor, rating: null, offersVideo: false, insuranceProviders: [] }} />,
    );
    expect(screen.queryByLabelText(/Rated/)).toBeNull();
    expect(screen.queryByText("Video visit")).toBeNull();
    expect(screen.queryByText(/Accepts/)).toBeNull();
  });

  it("shows nothing for a doctor without reviews", () => {
    renderWithIntl(<DoctorCard doctor={{ ...doctor, rating: null }} />);
    expect(screen.queryByLabelText(/Rated/)).toBeNull();
  });
});

// --- account navigation -----------------------------------------------------------------------

describe("account navigation", () => {
  // Settings is not behind a feature any more: name, phone and account deletion live there, so
  // every patient has that page even with every messaging feature switched off.
  it("offers settings even when no feature is on", async () => {
    stubApi({
      "GET /api/me/records": () => problem("FEATURE_DISABLED", 403),
      "GET /api/waiting-list": () => problem("FEATURE_DISABLED", 403),
      "GET /api/me/favorites": () => problem("FEATURE_DISABLED", 403),
    });
    renderWithIntl(<AccountNav features={allOff()} />);
    const nav = screen.getByRole("navigation", { name: "Account" });
    expect(within(nav).getAllByRole("link").map((a) => a.textContent)).toEqual([
      "My appointments",
      "Settings",
    ]);
    expect(within(nav).getByRole("link", { name: "Settings" }).getAttribute("href")).toBe(
      "/en/account/settings",
    );
  });

  // The medical file and the waiting list belong to the clinic the patient goes to, and a clinic
  // override is invisible in the deployment-wide switches. The links therefore follow the
  // endpoint's own answer: off platform-wide but on for the patient's clinic still shows them.
  it("shows the medical file and the waiting list when their endpoints answer, platform keys off", async () => {
    stubApi({
      "GET /api/me/records": () => Response.json({ entries: [], medicalInfo: null }),
      "GET /api/waiting-list": () => Response.json([]),
      "GET /api/me/favorites": () => Response.json([]),
    });
    renderWithIntl(<AccountNav features={allOff()} />);
    expect(await screen.findByRole("link", { name: "My records" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Waiting list" })).toBeTruthy();
  });

  // B17: favourites is a per-clinic switch, so the deployment default being off says nothing. The link follows the
  // endpoint: an answer means the patient has a favourite somewhere, FEATURE_DISABLED means he has not.
  it("shows the favourites link when the endpoint answers, with the deployment switch off", async () => {
    stubApi({
      "GET /api/me/records": () => problem("FEATURE_DISABLED", 403),
      "GET /api/waiting-list": () => problem("FEATURE_DISABLED", 403),
      "GET /api/me/favorites": () => Response.json([]),
    });
    renderWithIntl(<AccountNav features={allOff()} />);
    expect(await screen.findByRole("link", { name: "Favourite doctors" })).toBeTruthy();
  });

  it("hides the favourites link when the endpoint refuses it", async () => {
    stubApi({
      "GET /api/me/records": () => problem("FEATURE_DISABLED", 403),
      "GET /api/waiting-list": () => problem("FEATURE_DISABLED", 403),
      "GET /api/me/favorites": () => problem("FEATURE_DISABLED", 403),
    });
    renderWithIntl(<AccountNav features={allOff()} />);
    await waitFor(() => expect(screen.getByRole("navigation", { name: "Account" })).toBeTruthy());
    expect(screen.queryByRole("link", { name: "Favourite doctors" })).toBeNull();
  });

  it("keeps the family entry behind its platform switch", async () => {
    stubApi({
      "GET /api/me/records": () => Response.json({ entries: [], medicalInfo: null }),
      "GET /api/waiting-list": () => Response.json([]),
      "GET /api/me/favorites": () => Response.json([]),
    });
    renderWithIntl(<AccountNav features={{ ...allOff(), familyAccounts: true }} />);
    const nav = screen.getByRole("navigation", { name: "Account" });
    expect(within(nav).getByRole("link", { name: "Family" })).toBeTruthy();
    await waitFor(() => expect(within(nav).getByRole("link", { name: "My records" })).toBeTruthy());
  });
});

// --- appointments ----------------------------------------------------------------------------

const appointment: Appointment = {
  id: "a1",
  status: "Confirmed",
  slotId: "s1",
  startsAt: "2099-01-02T09:00:00Z",
  endsAt: "2099-01-02T09:30:00Z",
  startsAtLocal: "2099-01-02T11:00:00+02:00",
  timezone: "Africa/Cairo",
  doctor: { id: "d1", slug: "omar-farouk", name: "Dr. Omar Farouk" },
  clinic: { id: "c1", name: "Clinic", address: "12 Road 9", phone: "+20225550100" },
  mode: "Video",
  priceEgp: 450,
  discountEgp: 100,
  totalEgp: 350,
  paymentStatus: "Unpaid",
  familyMember: { id: "m1", fullName: "Yassin Ahmed", relation: "Child" },
  insurance: { provider: { id: "p1", name: "Nile Medical Insurance" }, memberNumber: "NM-5530", status: "Approved" },
};
const completed: Appointment = {
  ...appointment,
  id: "a2",
  status: "Completed",
  mode: "InPerson",
  canReview: true,
  review: null,
  paymentStatus: "Paid",
};
const page = (items: unknown[]) => ({ items, page: 1, pageSize: 50, totalCount: items.length });
const listRoutes = () => ({
  "GET /api/me": () => Response.json(patient),
  "GET /api/appointments": (url: string) =>
    Response.json(page(url.includes("scope=upcoming") ? [appointment] : [completed])),
});

describe("my appointments with phase-2 features", () => {
  // Every appointment belongs to a clinic, so the extras follow the appointment's own answer: the API
  // leaves mode, insurance, review and canReview out when that clinic has the switch off.
  it("shows none of the extras the API did not return", async () => {
    stubApi({
      ...listRoutes(),
      "GET /api/appointments": (url: string) =>
        Response.json(
          page(
            url.includes("scope=upcoming")
              ? [{ ...appointment, mode: "InPerson", insurance: null }]
              : [{ ...completed, canReview: false, review: null }],
          ),
        ),
    });
    renderWithIntl(<AppointmentsView features={allOff()} />);
    await screen.findByRole("button", { name: "Reschedule" });
    for (const text of [/Pay online/, /Join video/, /Video visit/, /For Yassin/, /Nile Medical/]) {
      expect(screen.queryByText(text)).toBeNull();
    }
    expect(screen.queryByRole("button", { name: /Pay online|Join video/ })).toBeNull();
  });

  it("shows the video visit and the insurance the clinic returned, with the platform switches off", async () => {
    stubApi(listRoutes());
    renderWithIntl(<AppointmentsView features={allOff()} />);
    expect(await screen.findByText("Video visit")).toBeTruthy();
    expect(screen.getByText("Nile Medical Insurance: approved")).toBeTruthy();
  });

  it("shows price, discount, total, payment status, family member, video and insurance when on", async () => {
    stubApi(listRoutes());
    renderWithIntl(<AppointmentsView features={allOn()} />);
    expect(await screen.findByText("For Yassin Ahmed (Child)")).toBeTruthy();
    expect(screen.getByText("Video visit")).toBeTruthy();
    expect(screen.getByText("Nile Medical Insurance: approved")).toBeTruthy();
    expect(screen.getByText("Discount")).toBeTruthy();
    expect(screen.getByText("Total")).toBeTruthy();
    expect(screen.getAllByText("Pay at the clinic").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Pay online" })).toBeTruthy();
    // The video window is far in the future, so the join button is disabled.
    expect((screen.getByRole("button", { name: "Join video" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("shows the appointment price whenever the clinic's prices are public, with no discount and no online payment", async () => {
    stubApi({
      ...listRoutes(),
      "GET /api/appointments": (url: string) =>
        Response.json(
          page(
            url.includes("scope=upcoming")
              ? [{ ...appointment, discountEgp: 0, totalEgp: 450 }]
              : [completed],
          ),
        ),
    });
    renderWithIntl(<AppointmentsView features={{ ...allOff(), publicPrices: true }} />);
    expect(await screen.findByText("Total")).toBeTruthy();
    expect(screen.getAllByText(/450/).length).toBeGreaterThan(0);
    expect(screen.queryByText("Discount")).toBeNull();
  });

  it("hides the price when the platform switch for public prices is off", async () => {
    stubApi(listRoutes());
    renderWithIntl(
      <AppointmentsView features={{ ...allOff(), publicPrices: false, onlinePayments: false }} />,
    );
    await screen.findByRole("button", { name: "Reschedule" });
    expect(screen.queryByText("Total")).toBeNull();
  });

  it("offers 'Rate your visit' on a completed appointment and sends the rating", async () => {
    const calls = stubApi({
      ...listRoutes(),
      "POST /api/appointments/a2/review": () => Response.json({ ...completed, canReview: false }, { status: 201 }),
    });
    renderWithIntl(<AppointmentsView features={allOn()} />);
    fireEvent.click(await screen.findByRole("tab", { name: "Past" }));
    fireEvent.click(await screen.findByRole("button", { name: "Rate your visit" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit rating" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Please choose a rating from 1 to 5 stars.");

    fireEvent.click(screen.getByLabelText("4 stars"));
    fireEvent.change(screen.getByLabelText("Comment (optional)"), { target: { value: "Gentle and quick" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit rating" }));
    expect(await screen.findByText("Thank you for rating your visit.")).toBeTruthy();
    const post = calls.find((c) => c.key === "POST /api/appointments/a2/review")!;
    expect(JSON.parse(post.init.body as string)).toEqual({ rating: 4, comment: "Gentle and quick" });
  });

  it("offers 'Rate your visit' on what the clinic allows, not on the platform switch", async () => {
    stubApi(listRoutes());
    // The platform has reviews off, but this appointment came back with canReview: the clinic allows it.
    renderWithIntl(<AppointmentsView features={allOff()} />);
    fireEvent.click(await screen.findByRole("tab", { name: "Past" }));
    await screen.findByText("Completed");
    expect(screen.getByRole("button", { name: "Rate your visit" })).toBeTruthy();
  });

  it("hides 'Rate your visit' when the API says it cannot be reviewed", async () => {
    stubApi({
      ...listRoutes(),
      "GET /api/appointments": (url: string) =>
        Response.json(
          page(url.includes("scope=upcoming") ? [appointment] : [{ ...completed, canReview: false }]),
        ),
    });
    renderWithIntl(<AppointmentsView features={allOn()} />);
    fireEvent.click(await screen.findByRole("tab", { name: "Past" }));
    await screen.findByText("Completed");
    expect(screen.queryByRole("button", { name: "Rate your visit" })).toBeNull();
  });

  it("maps NOT_REVIEWABLE / ALREADY_REVIEWED to friendly messages", async () => {
    stubApi({
      ...listRoutes(),
      "POST /api/appointments/a2/review": () => problem("ALREADY_REVIEWED", 409),
    });
    renderWithIntl(<AppointmentsView features={allOn()} />);
    fireEvent.click(await screen.findByRole("tab", { name: "Past" }));
    fireEvent.click(await screen.findByRole("button", { name: "Rate your visit" }));
    fireEvent.click(screen.getByLabelText("5 stars"));
    fireEvent.click(screen.getByRole("button", { name: "Submit rating" }));
    expect(await screen.findByText("You have already rated this visit.")).toBeTruthy();
  });
});

// --- video join --------------------------------------------------------------------------------

describe("VideoJoin", () => {
  const startsAt = Date.parse("2026-11-20T10:00:00Z");
  const video = {
    ...appointment,
    startsAt: new Date(startsAt).toISOString(),
    endsAt: new Date(startsAt + 30 * 60_000).toISOString(),
  };

  it("is disabled before the window opens and says when it opens", () => {
    vi.useFakeTimers({ now: startsAt - 60 * 60_000 });
    try {
      renderWithIntl(<VideoJoin appointment={video} />);
      expect((screen.getByRole("button", { name: "Join video" }) as HTMLButtonElement).disabled).toBe(true);
      expect(screen.getByText(/Opens at .* 15 minutes before the visit/)).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it("opens the join URL inside the window", async () => {
    vi.useFakeTimers({ now: startsAt - 10 * 60_000, shouldAdvanceTime: true });
    try {
      stubApi({
        "GET /api/appointments/a1/video": () =>
          Response.json({ joinUrl: "https://meet.jit.si/room", opensAt: "", closesAt: "" }),
      });
      const open = vi.fn();
      renderWithIntl(<VideoJoin appointment={video} open={open} />);
      const button = screen.getByRole("button", { name: "Join video" }) as HTMLButtonElement;
      expect(button.disabled).toBe(false);
      fireEvent.click(button);
      await waitFor(() => expect(open).toHaveBeenCalledWith("https://meet.jit.si/room"));
    } finally {
      vi.useRealTimers();
    }
  });

  it("refuses to open a video URL that is not https", async () => {
    vi.useFakeTimers({ now: startsAt - 10 * 60_000, shouldAdvanceTime: true });
    try {
      stubApi({
        "GET /api/appointments/a1/video": () =>
          Response.json({ joinUrl: "javascript:alert(1)", opensAt: "", closesAt: "" }),
      });
      const open = vi.fn();
      renderWithIntl(<VideoJoin appointment={video} open={open} />);
      fireEvent.click(screen.getByRole("button", { name: "Join video" }));
      expect(await screen.findByRole("alert")).toBeTruthy();
      expect(open).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("explains VIDEO_NOT_OPEN, and disappears 30 minutes after the end or for in-person visits", async () => {
    vi.useFakeTimers({ now: startsAt, shouldAdvanceTime: true });
    try {
      stubApi({ "GET /api/appointments/a1/video": () => problem("VIDEO_NOT_OPEN", 409) });
      const { unmount } = renderWithIntl(<VideoJoin appointment={video} open={vi.fn()} />);
      fireEvent.click(screen.getByRole("button", { name: "Join video" }));
      expect(await screen.findByText(/video room is not open yet/)).toBeTruthy();
      unmount();

      renderWithIntl(<VideoJoin appointment={{ ...video, mode: "InPerson" }} />);
      expect(screen.queryByRole("button", { name: "Join video" })).toBeNull();
    } finally {
      vi.useRealTimers();
    }
    vi.useFakeTimers({ now: startsAt + 61 * 60_000 });
    try {
      renderWithIntl(<VideoJoin appointment={video} />);
      expect(screen.queryByRole("button", { name: "Join video" })).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

// --- booking flow ------------------------------------------------------------------------------

const bookable: DoctorProfile = {
  id: "d1",
  slug: "omar-farouk",
  name: "Dr. Omar Farouk",
  photoUrl: null,
  specialty: { id: "s1", slug: "orthodontics", name: "Orthodontics" },
  clinic: { id: "c1", slug: "moonlight", name: "Clinic", city: "Cairo", address: "12 Road 9", phone: "+20225550100", timezone: "Africa/Cairo" },
  bio: null,
  consultationFeeEgp: 400,
  offersVideo: true,
  insuranceProviders: [{ id: "p1", name: "Nile Medical Insurance" }],
  services: [{ id: "sv1", name: "Braces consultation", durationMinutes: 30, priceEgp: 400 }],
};
const slots = {
  doctorId: "d1",
  timezone: "Africa/Cairo",
  days: [{ date: iso(1), slots: [{ id: "s1", startsAt: "2026-11-02T07:00:00Z", endsAt: "2026-11-02T07:30:00Z", local: "09:00" }] }],
};
const booked = { ...appointment, mode: "Video", familyMember: null };

async function toConfirm() {
  fireEvent.click(await screen.findByRole("button", { name: /^0?9:00\s?am$/i }));
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  await screen.findByRole("button", { name: "Confirm booking" });
}
const bookingRoutes = (extra: Record<string, (url: string, init: RequestInit) => Response> = {}) => ({
  "GET /api/doctors/omar-farouk/slots": () => Response.json(slots),
  "GET /api/me": () => Response.json(patient),
  "GET /api/me/family": () => Response.json([{ id: "m1", fullName: "Yassin Ahmed", relation: "Child" }]),
  "POST /api/appointments": () => Response.json(booked, { status: 201 }),
  ...extra,
});

describe("booking flow with features off", () => {
  it("shows no family picker, visit type, insurance or coupon, and sends only the basics", async () => {
    const calls = stubApi(bookingRoutes());
    renderWithIntl(<BookingFlow doctor={bookable} features={allOff()} />);
    await toConfirm();
    expect(screen.queryByLabelText("Booking for")).toBeNull();
    expect(screen.queryByText("Type of visit")).toBeNull();
    expect(screen.queryByLabelText("Insurance provider")).toBeNull();
    expect(screen.queryByLabelText("Coupon code")).toBeNull();
    expect(screen.queryByText("Discount")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Confirm booking" }));
    await screen.findByText("Your appointment is confirmed");
    const post = calls.find((c) => c.key === "POST /api/appointments")!;
    expect(JSON.parse(post.init.body as string)).toEqual({ slotId: "s1" });
    expect(calls.some((c) => c.key.includes("/api/me/family"))).toBe(false);
    expect(screen.queryByRole("button", { name: "Pay online" })).toBeNull();
  });

  it("ignores a video-only doctor field when the video feature is off", async () => {
    stubApi(bookingRoutes());
    renderWithIntl(<BookingFlow doctor={bookable} features={{ ...allOn(), videoConsultation: false, insurance: false }} />);
    await toConfirm();
    expect(screen.queryByText("Type of visit")).toBeNull();
    expect(screen.queryByLabelText("Insurance provider")).toBeNull();
  });
});

describe("booking flow with features on", () => {
  it("books for a family member, by video, with insurance and a validated coupon", async () => {
    const calls = stubApi(
      bookingRoutes({
        "POST /api/coupons/validate": () => Response.json({ valid: true, discountEgp: 80, totalEgp: 320 }),
      }),
    );
    renderWithIntl(<BookingFlow doctor={bookable} features={allOn()} />);
    await toConfirm();

    // The picker fills its list after /api/me/family answers. Choosing before the member's option
    // exists leaves the select on "Myself", so the booking goes out without a familyMemberId — the
    // one race that made this test fail on CI. Wait for the option, not just for the select.
    const forField = (await screen.findByLabelText("Booking for")) as HTMLSelectElement;
    await screen.findByRole("option", { name: "Yassin Ahmed — Child" });
    fireEvent.change(forField, { target: { value: "m1" } });
    fireEvent.click(screen.getByLabelText(/Video visit/));
    fireEvent.change(screen.getByLabelText("Insurance provider"), { target: { value: "p1" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm booking" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Please enter your insurance member number.");

    fireEvent.change(screen.getByLabelText("Member number"), { target: { value: "NM-5530-1182" } });
    fireEvent.change(screen.getByLabelText("Coupon code"), { target: { value: "welcome20" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(await screen.findByText(/Code WELCOME20 applied/)).toBeTruthy();
    // Live total in the summary.
    expect(screen.getByText("Total").parentElement!.textContent).toMatch(/320/);

    fireEvent.click(screen.getByRole("button", { name: "Confirm booking" }));
    await screen.findByText("Your appointment is confirmed");
    const post = calls.find((c) => c.key === "POST /api/appointments")!;
    expect(JSON.parse(post.init.body as string)).toEqual({
      slotId: "s1",
      familyMemberId: "m1",
      mode: "Video",
      insurance: { providerId: "p1", memberNumber: "NM-5530-1182" },
      couponCode: "WELCOME20",
    });
    // After booking: pay online is offered.
    expect(screen.getByRole("button", { name: "Pay online" })).toBeTruthy();
  });

  it("will not book while the coupon is refused, and maps COUPON_INVALID from the server", async () => {
    const calls = stubApi(
      bookingRoutes({
        "POST /api/coupons/validate": () => Response.json({ valid: false, discountEgp: 0, totalEgp: 400, reason: "Expired" }),
        "POST /api/appointments": () =>
          Response.json({ code: "COUPON_INVALID", status: 422, reason: "Exhausted" }, { status: 422 }),
      }),
    );
    renderWithIntl(<BookingFlow doctor={bookable} features={allOn()} />);
    await toConfirm();
    fireEvent.change(screen.getByLabelText("Coupon code"), { target: { value: "OLDDEAL" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    await screen.findByText("This offer has expired.", { selector: "span" });
    fireEvent.click(screen.getByRole("button", { name: "Confirm booking" }));
    expect((await screen.findByRole("alert")).textContent).toBe("This offer has expired.");
    expect(calls.some((c) => c.key === "POST /api/appointments")).toBe(false);
  });
});

// --- slot picker: waiting list and closed dates ------------------------------------------------

describe("slot picker with waiting list and holidays", () => {
  it("hides empty days and holidays when the features are off", async () => {
    stubApi({
      "GET /api/doctors/d/slots": () =>
        Response.json({
          doctorId: "d1",
          timezone: "Africa/Cairo",
          days: [{ date: iso(1), slots: [{ id: "s1", startsAt: "", endsAt: "", local: "09:00" }] }],
          closedDates: [{ date: iso(2), name: "Revolution Day" }],
        }),
    });
    renderWithIntl(<SlotPicker doctorSlug="d" timezone="Africa/Cairo" onSelect={vi.fn()} features={{}} />);
    await screen.findByRole("button", { name: /9:00/ });
    expect(screen.getAllByRole("option")).toHaveLength(1);
    expect(screen.queryByText("Closed")).toBeNull();
    expect(screen.queryByText("Revolution Day")).toBeNull();
  });

  it("opens on the day a dated link names, not on the first day with slots", async () => {
    stubApi({
      "GET /api/doctors/d/slots": () =>
        Response.json({
          doctorId: "d1",
          timezone: "Africa/Cairo",
          days: [
            { date: iso(1), slots: [{ id: "s1", startsAt: "", endsAt: "", local: "09:00" }] },
            { date: iso(4), slots: [{ id: "s2", startsAt: "", endsAt: "", local: "11:00" }] },
          ],
        }),
    });
    renderWithIntl(
      <SlotPicker doctorSlug="d" timezone="Africa/Cairo" onSelect={vi.fn()} initialDate={iso(4)} />,
    );
    const options = await screen.findAllByRole("option");
    const target = options.find((option) => option.getAttribute("aria-selected") === "true")!;
    expect(within(target).getByText(String(Number(iso(4).slice(-2))))).toBeTruthy();
    expect(await screen.findByRole("button", { name: /11:00/ })).toBeTruthy();
  });

  it("shows closed dates with their name, and no booking or waiting list on them", async () => {
    stubApi({
      "GET /api/doctors/d/slots": () =>
        Response.json({
          doctorId: "d1",
          timezone: "Africa/Cairo",
          days: [{ date: iso(1), slots: [{ id: "s1", startsAt: "", endsAt: "", local: "09:00" }] }],
          closedDates: [{ date: iso(2), name: "Revolution Day" }],
        }),
    });
    renderWithIntl(<SlotPicker doctorSlug="d" timezone="Africa/Cairo" onSelect={vi.fn()} features={{ holidayCalendar: true }} />);
    await screen.findByRole("button", { name: /9:00/ });
    const options = screen.getAllByRole("option");
    expect(options).toHaveLength(14);
    expect(within(options[2]).getByText("Closed")).toBeTruthy();
    fireEvent.click(options[2]);
    expect(screen.getByText("Revolution Day")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Join the waiting list" })).toBeNull();
  });

  it("offers the waiting list on a day with no open slots and joins it", async () => {
    const calls = stubApi({
      "GET /api/doctors/d/slots": () =>
        Response.json({
          doctorId: "d1",
          timezone: "Africa/Cairo",
          days: [{ date: iso(1), slots: [{ id: "s1", startsAt: "", endsAt: "", local: "09:00" }] }],
        }),
      "POST /api/waiting-list": () => Response.json({ id: "w1", status: "Waiting" }, { status: 201 }),
    });
    renderWithIntl(
      <SlotPicker doctorSlug="d" timezone="Africa/Cairo" onSelect={vi.fn()} features={{ waitingList: true }} serviceId="sv1" />,
    );
    await screen.findByRole("button", { name: /9:00/ });
    const options = screen.getAllByRole("option");
    expect(within(options[2]).getByText("No slots")).toBeTruthy();
    fireEvent.click(options[2]);
    expect(screen.getByText("No open slots on this day", { selector: "p.font-bold" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Join the waiting list" }));

    expect(await screen.findByText(/You are on the waiting list for/)).toBeTruthy();
    const post = calls.find((c) => c.key === "POST /api/waiting-list")!;
    expect(JSON.parse(post.init.body as string)).toEqual({ doctorId: "d1", date: iso(2), serviceId: "sv1" });
    expect(screen.getByRole("link", { name: "View my waiting list" }).getAttribute("href")).toBe("/en/account/waiting-list");
  });

  it("does not call /me/family or show the picker for a guest on a full day", async () => {
    const calls = stubApi({
      "GET /api/doctors/d/slots": () => Response.json({ doctorId: "d1", timezone: "Africa/Cairo", days: [] }),
      "GET /api/me": () => problem("UNAUTHORIZED", 401),
      "GET /api/me/family": () => problem("UNAUTHORIZED", 401),
    });
    renderWithIntl(
      <SlotPicker doctorSlug="d" timezone="Africa/Cairo" onSelect={vi.fn()} features={{ waitingList: true, familyAccounts: true }} />,
    );
    await screen.findByRole("button", { name: "Join the waiting list" });
    await waitFor(() => expect(calls.some((c) => c.key === "GET /api/me")).toBe(true));
    expect(calls.some((c) => c.key === "GET /api/me/family")).toBe(false);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows the family picker on a full day once signed in", async () => {
    stubApi({
      "GET /api/doctors/d/slots": () => Response.json({ doctorId: "d1", timezone: "Africa/Cairo", days: [] }),
      "GET /api/me": () => Response.json(patient),
      "GET /api/me/family": () => Response.json([]),
    });
    renderWithIntl(
      <SlotPicker doctorSlug="d" timezone="Africa/Cairo" onSelect={vi.fn()} features={{ waitingList: true, familyAccounts: true }} />,
    );
    expect(await screen.findByLabelText(/Booking for/)).toBeTruthy();
  });

  it("maps ALREADY_WAITING and asks guests to sign in", async () => {
    let attempt = 0;
    stubApi({
      "GET /api/doctors/d/slots": () => Response.json({ doctorId: "d1", timezone: "Africa/Cairo", days: [] }),
      "POST /api/waiting-list": () => (attempt++ === 0 ? problem("UNAUTHORIZED", 401) : problem("ALREADY_WAITING", 409)),
    });
    renderWithIntl(<SlotPicker doctorSlug="d" timezone="Africa/Cairo" onSelect={vi.fn()} features={{ waitingList: true }} />);
    fireEvent.click(await screen.findByRole("button", { name: "Join the waiting list" }));
    expect(await screen.findByRole("link", { name: "Sign in" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Join the waiting list" }));
    expect(await screen.findByText("You are already on the waiting list for this day.")).toBeTruthy();
  });
});

// --- settings ----------------------------------------------------------------------------------

describe("account settings", () => {
  it("shows the WhatsApp toggle only with the WhatsApp feature, and saves immediately", async () => {
    const calls = stubApi({
      "GET /api/me": () => Response.json({ ...patient, whatsAppOptIn: true, marketingOptIn: false }),
      "PUT /api/me": (_url, init) => Response.json({ ...patient, whatsAppOptIn: false, marketingOptIn: false, ...JSON.parse(init.body as string) }),
    });
    renderWithIntl(<SettingsView features={{ ...allOff(), whatsappReminders: true }} />);
    const whatsapp = await screen.findByRole("switch", { name: "WhatsApp reminders" });
    expect(whatsapp.getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("switch", { name: "Offers and reminders to come back" }).getAttribute("aria-checked")).toBe("false");

    fireEvent.click(whatsapp);
    expect(await screen.findByText("Your preferences were saved.")).toBeTruthy();
    expect(whatsapp.getAttribute("aria-checked")).toBe("false");
    expect(JSON.parse(calls.find((c) => c.key === "PUT /api/me")!.init.body as string)).toEqual({ whatsAppOptIn: false });
  });

  it("shows only the offers toggle for promotions without WhatsApp, and rolls back on error", async () => {
    stubApi({
      "GET /api/me": () => Response.json({ ...patient, marketingOptIn: true }),
      "PUT /api/me": () => problem("INTERNAL_ERROR", 500),
    });
    renderWithIntl(<SettingsView features={{ ...allOff(), promotions: true }} />);
    const offers = await screen.findByRole("switch", { name: "Offers and reminders to come back" });
    expect(screen.queryByRole("switch", { name: "WhatsApp reminders" })).toBeNull();
    fireEvent.click(offers);
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(offers.getAttribute("aria-checked")).toBe("true");
  });
});

// --- offers and reviews list -------------------------------------------------------------------

describe("DoctorCard prices", () => {
  const doctor = {
    id: "d1",
    slug: "amr",
    name: "Dr. Amr Hassan",
    specialty: { id: "s1", slug: "general-dentistry", name: "General Dentistry" },
    clinic: { id: "c1", slug: "smile", name: "Smile Care", city: "Cairo" },
    yearsExperience: 8,
    consultationFeeEgp: null as number | null,
  };

  it("says where the price is when the doctor hides his own", () => {
    renderWithIntl(<DoctorCard doctor={doctor} showPriceAtClinic />);
    expect(screen.getByText("Price at the clinic")).toBeTruthy();
  });

  it("shows nothing when the clinic hides prices altogether", () => {
    renderWithIntl(<DoctorCard doctor={doctor} />);
    expect(screen.queryByText("Price at the clinic")).toBeNull();
  });

  it("shows the fee when the doctor publishes it", () => {
    renderWithIntl(<DoctorCard doctor={{ ...doctor, consultationFeeEgp: 300 }} showPriceAtClinic />);
    expect(screen.queryByText("Price at the clinic")).toBeNull();
  });
});

describe("OfferCard", () => {
  it("shows the discount, validity and a copyable code", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    renderWithIntl(
      <OfferCard
        offer={{
          code: "WELCOME20",
          title: "20% off your first visit",
          description: "For new patients.",
          discountType: "Percent",
          value: 20,
          validTo: "2027-01-15",
        }}
      />,
    );
    expect(screen.getByText("20% off")).toBeTruthy();
    expect(screen.getByText(/Valid until/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Copy code" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith("WELCOME20"));
    expect(await screen.findByRole("button", { name: "Copied" })).toBeTruthy();
  });

  it("is localized with a flat EGP discount", () => {
    renderWithIntl(
      <OfferCard offer={{ code: "SMILE100", title: "عرض", discountType: "Fixed", value: 100, validTo: "2027-01-15" }} />,
      "ar",
    );
    expect(screen.getByText(/خصم .*ج\.م/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "نسخ الكود" })).toBeTruthy();
  });

  it("draws the console's banner across the top of the card", () => {
    const { container } = renderWithIntl(
      <OfferCard
        offer={{
          code: "WELCOME20",
          title: "20% off your first visit",
          discountType: "Percent",
          value: 20,
          validTo: "2027-01-15",
          imageUrl: "https://storage.example/offers/banner.png",
        }}
      />,
    );
    const banner = container.querySelector("img");
    expect(banner?.getAttribute("src")).toBe("https://storage.example/offers/banner.png");
    // The console asks clinics for a 16:9 image, so the band is that shape whatever arrives.
    expect(banner?.className).toContain("aspect-video");
    expect(banner?.className).toContain("object-cover");
    // The card's own content still follows the banner.
    expect(screen.getByText("20% off your first visit")).toBeTruthy();
  });

  it("keeps the plain card when the offer has no banner", () => {
    const { container } = renderWithIntl(
      <OfferCard offer={{ code: "SMILE100", title: "عرض", discountType: "Fixed", value: 100, validTo: "2027-01-15" }} />,
    );
    expect(container.querySelector("img")).toBeNull();
  });

  it("names a platform offer and the clinics it reaches, and sends the patient to the doctors", () => {
    renderWithIntl(
      <OfferCard
        offer={{
          code: "PLATFORM20",
          title: "20% off your first visit",
          discountType: "Percent",
          value: 20,
          validTo: "2027-01-15",
          platformOffer: true,
          appliesToAllClinics: false,
          clinicCount: 3,
        }}
      />,
    );
    expect(screen.getByText("Platform offer")).toBeTruthy();
    expect(screen.getByText("Selected clinics: 3")).toBeTruthy();
    expect(screen.getByText("20% off your first visit")).toBeTruthy();
    // A platform coupon is not a clinic's, so the card offers the doctors search.
    expect(screen.getByRole("link", { name: "Book now" }).getAttribute("href")).toContain("/doctors");
  });

  it("says a platform offer is valid at every clinic", () => {
    renderWithIntl(
      <OfferCard
        offer={{
          code: "PLATFORM20",
          title: "20% off your first visit",
          discountType: "Percent",
          value: 20,
          validTo: "2027-01-15",
          platformOffer: true,
          appliesToAllClinics: true,
          clinicCount: 4,
        }}
      />,
    );
    expect(screen.getByText("Valid at every clinic")).toBeTruthy();
    expect(screen.queryByText(/Selected clinics/)).toBeNull();
  });

  it("keeps a clinic's own offer free of the platform badge", () => {
    renderWithIntl(
      <OfferCard offer={{ code: "SMILE100", title: "100 EGP off", discountType: "Fixed", value: 100, validTo: "2027-01-15" }} />,
    );
    expect(screen.queryByText("Platform offer")).toBeNull();
    expect(screen.queryByText(/Valid at every clinic|Selected clinics/)).toBeNull();
  });

  it("names the clinic a clinic's own offer belongs to and opens that clinic's doctors", () => {
    renderWithIntl(
      <OfferCard
        offer={{
          code: "SMILE100",
          title: "100 EGP off",
          discountType: "Fixed",
          value: 100,
          validTo: "2027-01-15",
          clinicId: "c1",
          clinicName: "Smile Care Clinic",
          clinicSlug: "smile-care",
        }}
      />,
    );
    // The code only works in its own clinic, so the card says which one and the button goes there.
    expect(screen.getByText("Only at Smile Care Clinic")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Book now" }).getAttribute("href")).toContain("/clinics/smile-care");
    expect(screen.queryByText("Platform offer")).toBeNull();
  });

  it("names the clinic in Arabic the way the app does", () => {
    renderWithIntl(
      <OfferCard
        offer={{
          code: "SMILE100",
          title: "عرض",
          discountType: "Fixed",
          value: 100,
          validTo: "2027-01-15",
          clinicId: "c1",
          clinicName: "عيادة سمايل كير",
          clinicSlug: "smile-care",
        }}
      />,
      "ar",
    );
    expect(screen.getByText("في عيادة سمايل كير فقط")).toBeTruthy();
  });
});

describe("ReviewsList", () => {
  const review = (n: number) => ({
    rating: 5,
    comment: `Comment ${n}`,
    patientFirstName: `Patient ${n}`,
    createdAt: "2026-10-01T10:00:00Z",
    reply: n === 1 ? "Thank you!" : null,
  });

  it("renders the first page with the clinic reply and loads more on demand", async () => {
    const calls = stubApi({
      "GET /api/doctors/sara-hassan/reviews": () =>
        Response.json({ items: [review(3)], page: 2, pageSize: 2, totalCount: 3 }),
    });
    renderWithIntl(
      <ReviewsList
        doctorSlug="sara-hassan"
        initial={{ items: [review(1), review(2)], page: 1, pageSize: 2, totalCount: 3 }}
      />,
    );
    expect(screen.getByText("Comment 1")).toBeTruthy();
    expect(screen.getByText("Reply from the clinic")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Show more reviews (1)" }));
    expect(await screen.findByText("Comment 3")).toBeTruthy();
    expect(calls[0].key).toBe("GET /api/doctors/sara-hassan/reviews");
    expect(screen.queryByRole("button", { name: /Show more/ })).toBeNull();
  });
});

// --- records -----------------------------------------------------------------------------------

describe("my records", () => {
  it("shows the flat doctorName and opens attachments through the site proxy", async () => {
    stubApi({
      "GET /api/me": () => Response.json(patient),
      "GET /api/me/records": () =>
        Response.json({
          medicalInfo: null,
          entries: [
            {
              id: "e1",
              kind: "Diagnosis",
              title: "Mild gingivitis",
              body: null,
              attachmentUrl: "/api/v1/me/records/e1/attachment",
              doctorName: "Dr. Amr Hassan",
              createdAt: "2026-11-01T09:30:00Z",
            },
            { id: "e2", kind: "Note", title: "Unsafe", attachmentUrl: "javascript:alert(1)", createdAt: "2026-11-01T09:30:00Z" },
          ],
        }),
    });
    renderWithIntl(<RecordsView familyAccounts={false} />);
    expect(await screen.findByText("Dr. Amr Hassan")).toBeTruthy();
    const links = screen.getAllByRole("link", { name: /attachment/i });
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute("href")).toBe("/api/me/records/e1/attachment");
  });

  // Ahmed, Dec 19, 2026: the patient sees his own X-ray and hears his own voice note, not a bare link.
  it("shows an X-ray as the image and a voice note as something to play", async () => {
    stubApi({
      "GET /api/me": () => Response.json(patient),
      "GET /api/me/records": () =>
        Response.json({
          medicalInfo: null,
          entries: [
            {
              id: "x1",
              kind: "Xray",
              title: "Upper left molar",
              attachmentUrl: "/api/v1/me/records/x1/attachment",
              createdAt: "2026-11-01T09:30:00Z",
            },
            {
              id: "v1",
              kind: "VoiceNote",
              title: "After the filling",
              attachmentUrl: "/api/v1/me/records/v1/attachment",
              createdAt: "2026-11-02T09:30:00Z",
            },
          ],
        }),
    });
    renderWithIntl(<RecordsView familyAccounts={false} />);

    const xray = (await screen.findByAltText("Open the X-ray")) as HTMLImageElement;
    expect(xray.getAttribute("src")).toBe("/api/me/records/x1/attachment");
    expect(screen.getByText("X-ray")).toBeTruthy();

    const audio = document.querySelector("audio");
    expect(audio?.getAttribute("src")).toBe("/api/me/records/v1/attachment");
    expect(screen.getByText("Voice note")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Play the voice note" }).getAttribute("href")).toBe(
      "/api/me/records/v1/attachment",
    );
  });

  // A clinic with the medical file switched off is not a failure: the page says so quietly.
  it("says the waiting list is not available instead of showing an error", async () => {
    stubApi({
      "GET /api/me": () => Response.json(patient),
      "GET /api/waiting-list": () => problem("FEATURE_DISABLED", 403),
    });
    renderWithIntl(<WaitingListView />);
    expect(await screen.findByText("This service isn't available right now.")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says the medical file is not available instead of showing an error", async () => {
    stubApi({
      "GET /api/me": () => Response.json(patient),
      "GET /api/me/records": () => problem("FEATURE_DISABLED", 403),
    });
    renderWithIntl(<RecordsView familyAccounts={false} />);
    expect(await screen.findByText("This service isn't available right now.")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
