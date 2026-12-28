import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { clinicConfig } from "@/lib/clinic-config";
import { formatEgyptPhone } from "@/lib/phone";
import { defaultFeatures } from "@/lib/features";
import { problem, renderWithIntl, stubApi } from "@/test/render";

import { SettingsView } from "./settings-view";

const features = defaultFeatures();

const patient = {
  id: "u1",
  phone: "+201012345678",
  fullName: "Ahmed",
  role: "Patient",
  preferredLanguage: "en" as const,
  whatsAppOptIn: true,
  marketingOptIn: true,
};

const me = () => Response.json(patient);

/**
 * Every settings page reads the governorates for the place pickers, so the tests answer that route
 * by default and only the tests about the pickers say anything else about it.
 */
const stubSettings = (routes: Parameters<typeof stubApi>[0]) =>
  stubApi({ "GET /api/places": () => Response.json([]), ...routes });

/** A past visit, the shape the API returns for GET /appointments?scope=past. */
const pastVisit = (extra: Record<string, unknown> = {}) => ({
  items: [
    {
      id: "a0",
      status: "Completed",
      slotId: "s0",
      startsAt: "2026-11-01T09:00:00Z",
      endsAt: "2026-11-01T09:30:00Z",
      startsAtLocal: "2026-11-01T11:00:00+02:00",
      timezone: "Africa/Cairo",
      doctor: { id: "d1", slug: "sara", name: "Dr. Sara" },
      clinic: { id: "c1", name: "Clinic", address: "12 Road 9", phone: "+20225781234" },
      ...extra,
    },
  ],
  page: 1,
  pageSize: 50,
  totalCount: 1,
});

const noPast = () => Response.json({ items: [], page: 1, pageSize: 50, totalCount: 0 });

/** Opens the delete panel and presses the destructive button. */
async function askToDelete() {
  fireEvent.click(await screen.findByRole("button", { name: "Delete my account" }));
  fireEvent.click(await screen.findByRole("button", { name: "Yes, delete my account" }));
}

describe("SettingsView account block", () => {
  it("shows the name, the phone and both new blocks", async () => {
    stubSettings({ "GET /api/me": me });
    renderWithIntl(<SettingsView features={features} />);

    expect(await screen.findByText("Ahmed")).toBeTruthy();
    expect(screen.getByText(/\+20 101 234 5678/)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Account" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Delete account" })).toBeTruthy();
  });

  it("saves an edited name and shows it straight away", async () => {
    const calls = stubSettings({
      "GET /api/me": me,
      "PUT /api/me": () => Response.json({ ...patient, fullName: "Ahmed Ali" }),
    });
    renderWithIntl(<SettingsView features={features} />);

    fireEvent.click(await screen.findByRole("button", { name: "Edit name" }));
    const field = screen.getByLabelText("Full name");
    fireEvent.change(field, { target: { value: "  Ahmed Ali  " } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Your name was saved.")).toBeTruthy();
    expect(screen.getByText("Ahmed Ali")).toBeTruthy();
    const put = calls.find((c) => c.key === "PUT /api/me");
    expect(JSON.parse(put!.init.body as string)).toEqual({ fullName: "Ahmed Ali" });
  });

  it("refuses a name shorter than two characters and one over 200, without calling the API", async () => {
    const calls = stubSettings({ "GET /api/me": me });
    renderWithIntl(<SettingsView features={features} />);

    fireEvent.click(await screen.findByRole("button", { name: "Edit name" }));
    const field = screen.getByLabelText("Full name");

    fireEvent.change(field, { target: { value: " A " } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByRole("alert").textContent).toContain("Please enter your name.");

    fireEvent.change(field, { target: { value: "ا".repeat(250) } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(screen.getByRole("alert").textContent).toContain("too long");

    expect(calls.some((c) => c.key === "PUT /api/me")).toBe(false);
  });

  it.each([
    ["123456"],
    ["١٢٣٤٥٦"],
    ["010-1234"],
  ])("refuses a name that is only digits (%s) without calling the API", async (digits) => {
    const calls = stubSettings({ "GET /api/me": me });
    renderWithIntl(<SettingsView features={features} />);

    fireEvent.click(await screen.findByRole("button", { name: "Edit name" }));
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: digits } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(screen.getByRole("alert").textContent).toContain("A name can't be only numbers.");
    expect(calls.some((c) => c.key === "PUT /api/me")).toBe(false);
  });

  it("still accepts a name that merely contains digits", async () => {
    const calls = stubSettings({
      "GET /api/me": me,
      "PUT /api/me": (_url, init) => Response.json({ ...me, ...JSON.parse(init.body as string) }),
    });
    renderWithIntl(<SettingsView features={features} />);

    fireEvent.click(await screen.findByRole("button", { name: "Edit name" }));
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Ahmed 2nd" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(await screen.findByText("Your name was saved.")).toBeTruthy();
    expect(calls.some((c) => c.key === "PUT /api/me")).toBe(true);
  });

  it("closes the name field without saving when cancelled", async () => {
    const calls = stubSettings({ "GET /api/me": me });
    renderWithIntl(<SettingsView features={features} />);

    fireEvent.click(await screen.findByRole("button", { name: "Edit name" }));
    fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Someone Else" } });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByLabelText("Full name")).toBeNull();
    expect(screen.getByText("Ahmed")).toBeTruthy();
    expect(calls.some((c) => c.key === "PUT /api/me")).toBe(false);
  });
});

describe("SettingsView delete account", () => {
  it("deletes the account, clears the site session and confirms what was kept", async () => {
    const calls = stubSettings({
      "GET /api/me": me,
      "GET /api/appointments": noPast,
      "DELETE /api/me": () => new Response(null, { status: 204 }),
      "POST /api/auth/logout": () => Response.json({ ok: true }),
    });
    renderWithIntl(<SettingsView features={features} />);

    await askToDelete();

    expect(await screen.findByRole("heading", { name: "Your account was deleted." })).toBeTruthy();
    expect(screen.getByText(/without your name or phone number/)).toBeTruthy();
    expect(calls.some((c) => c.key === "DELETE /api/me")).toBe(true);
    expect(calls.some((c) => c.key === "POST /api/auth/logout")).toBe(true);
  });

  it("keeps the account and names support with its number when the API refuses", async () => {
    const calls = stubSettings({
      "GET /api/me": me,
      "GET /api/appointments": noPast,
      "DELETE /api/me": () => problem("ACCOUNT_DELETE_REQUIRES_SUPPORT", 409),
    });
    renderWithIntl(<SettingsView features={features} />);

    await askToDelete();

    const title = await screen.findByRole("heading", {
      name: "This account cannot be deleted right now",
    });
    // The number is on screen, formatted and isolated, not only in the call link.
    expect(title.parentElement!.textContent).toContain(
      formatEgyptPhone(clinicConfig.supportPhone),
    );
    expect(screen.getByRole("link", { name: "Call support" }).getAttribute("href")).toBe(
      `tel:${clinicConfig.supportPhone}`,
    );
    expect(screen.getByRole("link", { name: "Contact us" }).getAttribute("href")).toBe("/en/contact");
    expect(calls.some((c) => c.key === "POST /api/auth/logout")).toBe(false);
    // The account is still there to use.
    expect(screen.getByText("Ahmed")).toBeTruthy();
  });

  it("refuses in its own words when the number is also a clinic account (CS0)", async () => {
    const calls = stubSettings({
      "GET /api/me": me,
      "GET /api/appointments": noPast,
      "DELETE /api/me": () => problem("STAFF_ACCOUNT_IN_PATIENT_SESSION", 409),
    });
    renderWithIntl(<SettingsView features={features} />);

    await askToDelete();

    const title = await screen.findByRole("heading", {
      name: "This number also has a clinic account",
    });
    expect(title.parentElement!.textContent).toContain(formatEgyptPhone(clinicConfig.supportPhone));
    expect(screen.getByRole("link", { name: "Call support" }).getAttribute("href")).toBe(
      `tel:${clinicConfig.supportPhone}`,
    );
    expect(calls.some((c) => c.key === "POST /api/auth/logout")).toBe(false);
    expect(screen.getByText("Ahmed")).toBeTruthy();
  });

  it("offers another try when the data changed during deletion", async () => {
    let attempts = 0;
    stubSettings({
      "GET /api/me": me,
      "DELETE /api/me": () => {
        attempts += 1;
        return attempts === 1
          ? problem("ACCOUNT_DELETE_RETRY", 409)
          : new Response(null, { status: 204 });
      },
      "POST /api/auth/logout": () => Response.json({ ok: true }),
    });
    renderWithIntl(<SettingsView features={features} />);

    await askToDelete();

    expect((await screen.findByRole("alert")).textContent).toContain("Something changed");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("heading", { name: "Your account was deleted." })).toBeTruthy();
    expect(attempts).toBe(2);
  });

  it("warns before the confirm step when a past visit carries a note", async () => {
    const calls = stubSettings({
      "GET /api/me": me,
      "GET /api/appointments": () => Response.json(pastVisit({ patientNote: "حساسية من البنج" })),
    });
    renderWithIntl(<SettingsView features={features} />);

    fireEvent.click(await screen.findByRole("button", { name: "Delete my account" }));

    const title = await screen.findByRole("heading", {
      name: "This account cannot be deleted right now",
    });
    const panel = title.parentElement!;
    expect(panel.textContent).toContain("past visit with a note or a cancellation reason");
    expect(panel.textContent).toContain(formatEgyptPhone(clinicConfig.supportPhone));
    expect(within(panel).getByRole("link", { name: "Call support" })).toBeTruthy();
    expect(within(panel).getByRole("link", { name: "Contact us" }).getAttribute("href")).toBe(
      "/en/contact",
    );
    // No button that can only end in a refusal, and nothing was sent.
    expect(screen.queryByRole("button", { name: "Yes, delete my account" })).toBeNull();
    expect(calls.some((c) => c.key === "DELETE /api/me")).toBe(false);
  });

  it("warns on a cancellation reason too, and closes back to the idle button", async () => {
    stubSettings({
      "GET /api/me": me,
      "GET /api/appointments": () => Response.json(pastVisit({ cancelReason: "كنت مسافر" })),
    });
    renderWithIntl(<SettingsView features={features} />);

    fireEvent.click(await screen.findByRole("button", { name: "Delete my account" }));
    await screen.findByRole("heading", { name: "This account cannot be deleted right now" });
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    expect(screen.getByRole("button", { name: "Delete my account" })).toBeTruthy();
  });

  it("asks for the confirm step when the past visits carry nothing", async () => {
    stubSettings({
      "GET /api/me": me,
      "GET /api/appointments": () => Response.json(pastVisit({ patientNote: "   " })),
    });
    renderWithIntl(<SettingsView features={features} />);

    fireEvent.click(await screen.findByRole("button", { name: "Delete my account" }));
    expect(await screen.findByRole("button", { name: "Yes, delete my account" })).toBeTruthy();
  });

  it("sends the patient to the sign-in panel when the session is already gone", async () => {
    stubSettings({
      "GET /api/me": me,
      "GET /api/appointments": noPast,
      "DELETE /api/me": () => problem("UNAUTHORIZED", 401),
    });
    renderWithIntl(<SettingsView features={features} />);

    await askToDelete();

    expect(
      await screen.findByRole("heading", { name: "Sign in to see your appointments" }),
    ).toBeTruthy();
  });

  it("leaves the account alone when the patient keeps it", async () => {
    const calls = stubSettings({ "GET /api/me": me, "GET /api/appointments": noPast });
    renderWithIntl(<SettingsView features={features} />);

    fireEvent.click(await screen.findByRole("button", { name: "Delete my account" }));
    fireEvent.click(await screen.findByRole("button", { name: "Keep my account" }));

    expect(screen.getByRole("button", { name: "Delete my account" })).toBeTruthy();
    expect(calls.some((c) => c.key === "DELETE /api/me")).toBe(false);
  });

  it("says the governorates did not load instead of showing two empty pickers", async () => {
    stubSettings({
      "GET /api/me": me,
      "GET /api/places": () => problem("INTERNAL_ERROR", 500),
    });
    renderWithIntl(<SettingsView features={features} />);

    expect(
      await screen.findByText(
        "The governorates could not be loaded. Check your connection and try again.",
      ),
    ).toBeTruthy();
    // The rest of the page still works: the name block and the account block are there.
    expect(screen.getByRole("heading", { name: "Account" })).toBeTruthy();
  });

  it("keeps the pickers quiet when the governorates do load", async () => {
    stubSettings({
      "GET /api/me": me,
      "GET /api/places": () =>
        Response.json([{ id: "g1", name: "Cairo", cities: [{ id: "c1", name: "Nasr City" }] }]),
    });
    renderWithIntl(<SettingsView features={features} />);

    expect(await screen.findByRole("option", { name: "Cairo" })).toBeTruthy();
    expect(screen.queryByText(/governorates could not be loaded/)).toBeNull();
  });

  it("carries the clinic's own wording about which visits are cancelled", async () => {
    stubSettings({ "GET /api/me": me, "GET /api/appointments": noPast });
    renderWithIntl(<SettingsView features={features} />, "ar");

    fireEvent.click(await screen.findByRole("button", { name: "حذف حسابي" }));

    // The panel opens on a check first; the confirm button is the sign that it has settled.
    const confirm = await screen.findByRole("button", { name: "نعم، احذف حسابي" });
    const panel = confirm.parentElement!.parentElement!;
    expect(
      within(panel).getByText(/سنلغي مواعيدك القادمة المؤكدة أو التي بانتظار التأكيد/),
    ).toBeTruthy();
  });
});
