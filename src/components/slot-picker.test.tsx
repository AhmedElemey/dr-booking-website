import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { renderWithIntl, stubApi } from "@/test/render";

import { SlotPicker } from "./slot-picker";

const slots = {
  doctorId: "d1",
  timezone: "Africa/Cairo",
  days: [
    {
      date: "2026-11-02",
      slots: [
        { id: "s1", startsAt: "2026-11-02T07:00:00Z", endsAt: "2026-11-02T07:30:00Z", local: "09:00" },
        { id: "s2", startsAt: "2026-11-02T07:30:00Z", endsAt: "2026-11-02T08:00:00Z", local: "09:30" },
      ],
    },
    {
      date: "2026-11-03",
      slots: [
        { id: "s3", startsAt: "2026-11-03T14:00:00Z", endsAt: "2026-11-03T14:30:00Z", local: "16:00" },
      ],
    },
  ],
};

describe("SlotPicker", () => {
  it("shows clinic-local times and reports the chosen slot with its date", async () => {
    const calls = stubApi({
      "GET /api/doctors/sara-hassan/slots": () => Response.json(slots),
    });
    const onSelect = vi.fn();
    renderWithIntl(
      <SlotPicker doctorSlug="sara-hassan" timezone="Africa/Cairo" onSelect={onSelect} />,
    );

    const first = await screen.findByRole("button", { name: /^0?9:00\s?am$/i });
    expect(calls[0].key).toBe("GET /api/doctors/sara-hassan/slots");
    expect(screen.getByText(/shown in Cairo/)).toBeTruthy();
    expect(screen.queryByText(/Africa\/Cairo/)).toBeNull();

    fireEvent.click(first);
    expect(onSelect).toHaveBeenCalledWith({ slot: slots.days[0].slots[0], date: "2026-11-02" });
  });

  it("switches day and lists that day's slots", async () => {
    stubApi({ "GET /api/doctors/d/slots": () => Response.json(slots) });
    renderWithIntl(<SlotPicker doctorSlug="d" timezone="Africa/Cairo" onSelect={vi.fn()} />);

    await screen.findByRole("button", { name: /^0?9:00\s?am$/i });
    const days = screen.getAllByRole("option");
    expect(days).toHaveLength(2);

    fireEvent.click(days[1]);
    await waitFor(() => expect(screen.getByRole("button", { name: /^0?4:00\s?pm$/i })).toBeTruthy());
    expect(screen.queryByRole("button", { name: /^0?9:00\s?am$/i })).toBeNull();
  });

  it("keeps a weekly-closed day, a full day and an unpublished day and labels each", async () => {
    // The API names the reason for every date with no open slot, so the picker can say which it is. The window the
    // picker asks for starts today in the clinic zone, so the fixture is built from the same dates.
    const dateIn = (days: number) =>
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Cairo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(Date.now() + days * 86_400_000));
    const withReasons = {
      doctorId: "d1",
      timezone: "Africa/Cairo",
      days: [
        {
          date: dateIn(0),
          slots: [
            { id: "s1", startsAt: new Date().toISOString(), endsAt: new Date().toISOString(), local: "09:00" },
          ],
        },
      ],
      closedDays: [
        { date: dateIn(1), reason: "WeeklyClosed" },
        { date: dateIn(2), reason: "Full" },
        { date: dateIn(3), reason: "NotPublished" },
        { date: dateIn(4), reason: "Holiday", name: "Eid" },
      ],
    };
    stubApi({ "GET /api/doctors/d/slots": () => Response.json(withReasons) });
    renderWithIntl(<SlotPicker doctorSlug="d" timezone="Africa/Cairo" onSelect={vi.fn()} />);

    await screen.findByRole("button", { name: /^0?9:00\s?am$/i });
    const options = screen.getAllByRole("option");

    // The full day's chip says so in one word, and the unpublished day keeps the quiet label instead of claiming to be
    // full. Both clients share these words with the mobile app.
    expect(options[2].textContent).toContain("Full");
    expect(options[3].textContent).toContain("No slots");

    fireEvent.click(options[1]);
    await waitFor(() => expect(screen.getByText("The clinic is closed every week")).toBeTruthy());
    expect(screen.getByText("No available appointments")).toBeTruthy();

    fireEvent.click(options[2]);
    await waitFor(() => expect(screen.getByText("This day is fully booked")).toBeTruthy());
    expect(screen.getByText("No available appointments")).toBeTruthy();

    fireEvent.click(options[3]);
    await waitFor(() => expect(screen.getByText("No available appointments")).toBeTruthy());

    fireEvent.click(options[4]);
    await waitFor(() => expect(screen.getByText(/Eid/)).toBeTruthy());
    expect(screen.getByText("The clinic is closed:")).toBeTruthy();
    expect(screen.getByText("No available appointments")).toBeTruthy();
  });

  it("labels a day the doctor is away on as his own leave", async () => {
    // doctorLeave: the doctor is away, so his whole day is closed even though the clinic is open. The patient reads the
    // leave, never the clinic's own reason for it.
    const dateIn = (days: number) =>
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Cairo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(Date.now() + days * 86_400_000));
    const onLeave = {
      doctorId: "d1",
      timezone: "Africa/Cairo",
      days: [
        {
          date: dateIn(0),
          slots: [
            { id: "s1", startsAt: new Date().toISOString(), endsAt: new Date().toISOString(), local: "09:00" },
          ],
        },
      ],
      closedDays: [{ date: dateIn(1), reason: "DoctorLeave" }],
    };
    stubApi({ "GET /api/doctors/d/slots": () => Response.json(onLeave) });
    renderWithIntl(<SlotPicker doctorSlug="d" timezone="Africa/Cairo" onSelect={vi.fn()} />);

    await screen.findByRole("button", { name: /^0?9:00\s?am$/i });
    const options = screen.getAllByRole("option");
    expect(options[1].textContent).toContain("Closed");

    fireEvent.click(options[1]);
    await waitFor(() => expect(screen.getByText("The doctor is away on this day")).toBeTruthy());
    expect(screen.getByText("No available appointments")).toBeTruthy();
  });

  it("says today's times are over instead of calling the day full", async () => {
    // The API gives today, with every time gone, the same "Full" reason as a booked-out day. For today the patient
    // needs to read that the day is over, not that it was fully booked; a later day keeps the full wording.
    const dateIn = (days: number) =>
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Cairo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(Date.now() + days * 86_400_000));
    const overToday = {
      doctorId: "d1",
      timezone: "Africa/Cairo",
      days: [
        {
          date: dateIn(1),
          slots: [
            { id: "s1", startsAt: new Date().toISOString(), endsAt: new Date().toISOString(), local: "09:00" },
          ],
        },
      ],
      closedDays: [
        { date: dateIn(0), reason: "Full" },
        { date: dateIn(2), reason: "Full" },
      ],
    };
    stubApi({ "GET /api/doctors/d/slots": () => Response.json(overToday) });
    renderWithIntl(<SlotPicker doctorSlug="d" timezone="Africa/Cairo" onSelect={vi.fn()} />);

    await screen.findByRole("button", { name: /^0?9:00\s?am$/i });
    const options = screen.getAllByRole("option");
    expect(options[0].textContent).toContain("No times left");
    expect(options[2].textContent).toContain("Full");

    fireEvent.click(options[0]);
    await waitFor(() => expect(screen.getByText("No times left today")).toBeTruthy());

    fireEvent.click(options[2]);
    await waitFor(() => expect(screen.getByText("This day is fully booked")).toBeTruthy());
    expect(screen.queryByText("No times left today")).toBeNull();
  });

  it("says the same Arabic sentence for a closed, a weekly-closed and a full day", async () => {
    // One story on both clients: the reason, then the same line that there is nothing to book. The day chip of a full
    // day reads مكتمل rather than لا مواعيد.
    const dateIn = (days: number) =>
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Cairo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(Date.now() + days * 86_400_000));
    const withReasons = {
      doctorId: "d1",
      timezone: "Africa/Cairo",
      days: [
        {
          date: dateIn(0),
          slots: [
            { id: "s1", startsAt: new Date().toISOString(), endsAt: new Date().toISOString(), local: "09:00" },
          ],
        },
      ],
      closedDays: [
        { date: dateIn(1), reason: "WeeklyClosed" },
        { date: dateIn(2), reason: "Full" },
        { date: dateIn(4), reason: "Holiday", name: "عيد الفطر" },
      ],
    };
    stubApi({ "GET /api/doctors/d/slots": () => Response.json(withReasons) });
    renderWithIntl(<SlotPicker doctorSlug="d" timezone="Africa/Cairo" onSelect={vi.fn()} />, "ar");

    await screen.findByRole("button", { name: /٩:٠٠/ });
    const options = screen.getAllByRole("option");

    fireEvent.click(options[1]);
    await waitFor(() => expect(screen.getByText("العيادة مغلقة أسبوعيًا")).toBeTruthy());
    expect(screen.getByText("لا توجد مواعيد متاحة")).toBeTruthy();

    fireEvent.click(options[2]);
    await waitFor(() => expect(screen.getByText("هذا اليوم مكتمل")).toBeTruthy());
    expect(options[2].textContent).toContain("مكتمل");
    expect(screen.getByText("لا توجد مواعيد متاحة")).toBeTruthy();

    // The holiday is the fourth day in the window: the third one is not in closedDays, so it stays unpublished.
    fireEvent.click(options[4]);
    await waitFor(() => expect(screen.getByText(/عيد الفطر/)).toBeTruthy());
    expect(screen.getByText("العيادة مغلقة:")).toBeTruthy();
    expect(screen.getByText("لا توجد مواعيد متاحة")).toBeTruthy();
  });

  it("renders Arabic digits and labels in Arabic", async () => {
    stubApi({ "GET /api/doctors/d/slots": () => Response.json(slots) });
    renderWithIntl(<SlotPicker doctorSlug="d" timezone="Africa/Cairo" onSelect={vi.fn()} />, "ar");

    expect(await screen.findByRole("button", { name: /٩:٠٠/ })).toBeTruthy();
    expect(screen.getByText("اختر اليوم")).toBeTruthy();
  });

  it("keeps the old empty state when every day in the window is only unpublished", async () => {
    // Nothing is closed and nothing is full: the clinic simply has not published a schedule. A strip of quiet days
    // would say less than the one line the page has always shown.
    const dateIn = (days: number) =>
      new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Cairo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(Date.now() + days * 86_400_000));
    const unpublished = {
      doctorId: "d1",
      timezone: "Africa/Cairo",
      days: [],
      closedDays: [
        { date: dateIn(0), reason: "NotPublished" },
        { date: dateIn(1), reason: "NotPublished" },
        { date: dateIn(2), reason: "NotPublished" },
      ],
    };
    stubApi({ "GET /api/doctors/d/slots": () => Response.json(unpublished) });
    renderWithIntl(<SlotPicker doctorSlug="d" timezone="Africa/Cairo" onSelect={vi.fn()} />);

    expect(await screen.findByText(/no open times in the next two weeks/)).toBeTruthy();
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("says so when the doctor has no open slots", async () => {
    stubApi({
      "GET /api/doctors/d/slots": () => Response.json({ doctorId: "d1", timezone: "Africa/Cairo", days: [] }),
    });
    renderWithIntl(<SlotPicker doctorSlug="d" timezone="Africa/Cairo" onSelect={vi.fn()} />);

    expect(await screen.findByText(/no open times in the next two weeks/)).toBeTruthy();
  });

  it("offers a retry when loading fails", async () => {
    let attempts = 0;
    stubApi({
      "GET /api/doctors/d/slots": () =>
        ++attempts === 1 ? new Response("down", { status: 502 }) : Response.json(slots),
    });
    renderWithIntl(<SlotPicker doctorSlug="d" timezone="Africa/Cairo" onSelect={vi.fn()} />);

    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("button", { name: /^0?9:00\s?am$/i })).toBeTruthy();
  });
});
