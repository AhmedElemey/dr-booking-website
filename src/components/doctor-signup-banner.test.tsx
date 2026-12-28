import { screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { problem, renderWithIntl, stubApi } from "@/test/render";

import { DoctorSignupBanner } from "./doctor-signup-banner";

// CS3 (dr-booking-backend#290): «هل أنت طبيب؟ سجّل عيادتك معنا.» for a visitor who is not signed in or a
// patient who has never booked, and only while the switch is on.
const patient = {
  id: "u1",
  phone: "+201012345678",
  fullName: "Ahmed",
  role: "Patient",
  preferredLanguage: "en",
};

const page = (totalCount: number) => ({
  items: [],
  page: 1,
  pageSize: 1,
  totalCount,
});

const title = "Are you a doctor? Register your clinic with us.";

describe("DoctorSignupBanner", () => {
  it("shows when the browser switch is on even if the server snapshot is off", async () => {
    const calls = stubApi({
      "GET /api/features": () => Response.json({ features: { clinicSignup: true } }),
      "GET /api/me": () => problem("UNAUTHORIZED", 401),
    });

    renderWithIntl(<DoctorSignupBanner enabled={false} />);

    expect(await screen.findByText(title)).toBeTruthy();
    expect(calls.map((call) => call.key)).toEqual(["GET /api/features", "GET /api/me"]);
  });

  it("hides when the browser switch is off even if the server snapshot is on", async () => {
    const calls = stubApi({
      "GET /api/features": () => Response.json({ features: { clinicSignup: false } }),
    });

    renderWithIntl(<DoctorSignupBanner enabled />);

    await waitFor(() => expect(screen.queryByText(title)).toBeNull());
    expect(calls.map((call) => call.key)).toEqual(["GET /api/features"]);
  });

  it("hides if the browser switch request fails", async () => {
    const calls = stubApi({ "GET /api/features": () => problem("SERVICE_BUSY", 503) });

    renderWithIntl(<DoctorSignupBanner enabled />);

    await waitFor(() => expect(screen.queryByText(title)).toBeNull());
    expect(calls.map((call) => call.key)).toEqual(["GET /api/features"]);
  });

  it("shows for a visitor who is not signed in", async () => {
    stubApi({
      "GET /api/features": () => Response.json({ features: { clinicSignup: true } }),
      "GET /api/me": () => problem("UNAUTHORIZED", 401),
    });

    renderWithIntl(<DoctorSignupBanner enabled />);

    expect(await screen.findByText(title)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Register your clinic" }).getAttribute("href")).toBe(
      "/en/register-clinic",
    );
  });

  it.each([
    ["ar", "للأطباء", "←", /نراجع الطلب/],
    ["en", "For doctors", "→", /We review the request/],
  ] as const)("uses the %s badge and arrow direction", async (locale, badge, arrow, descriptionPattern) => {
    stubApi({
      "GET /api/features": () => Response.json({ features: { clinicSignup: true } }),
      "GET /api/me": () => problem("UNAUTHORIZED", 401),
    });

    renderWithIntl(<DoctorSignupBanner enabled={false} />, locale);

    expect(await screen.findByText(badge)).toBeTruthy();
    expect(screen.getByText(arrow)).toBeTruthy();
    const description = screen.getByText(descriptionPattern);
    expect(description.className.split(" ")).toContain("hidden");
    expect(description.className.split(" ")).toContain("sm:block");

    const row = description.parentElement?.parentElement;
    const cta = screen.getByRole("link", { name: /Register your clinic|سجّل عيادتك/ });
    const rowClasses = row?.className.split(" ") ?? [];
    const ctaClasses = cta.className.split(" ");
    expect(rowClasses).toContain(locale === "ar" ? "flex" : "grid");
    expect(ctaClasses).toContain("shrink-0");
    if (locale === "ar") {
      expect(ctaClasses).not.toContain("w-full");
      expect(ctaClasses).not.toContain("col-span-2");
    } else {
      expect(ctaClasses).toContain("w-full");
      expect(ctaClasses).toContain("col-span-2");
    }
  });

  it("shows for a patient who has never booked", async () => {
    stubApi({
      "GET /api/features": () => Response.json({ features: { clinicSignup: true } }),
      "GET /api/me": () => Response.json(patient),
      "GET /api/appointments": () => Response.json(page(0)),
    });

    renderWithIntl(<DoctorSignupBanner enabled />);

    expect(await screen.findByText(title)).toBeTruthy();
  });

  it("stays away once the patient has a booking", async () => {
    stubApi({
      "GET /api/features": () => Response.json({ features: { clinicSignup: true } }),
      "GET /api/me": () => Response.json(patient),
      "GET /api/appointments": () => Response.json(page(2)),
    });

    renderWithIntl(<DoctorSignupBanner enabled />);

    await waitFor(() => expect(screen.queryByText(title)).toBeNull());
  });

  it("stays away from a clinic user", async () => {
    stubApi({
      "GET /api/features": () => Response.json({ features: { clinicSignup: true } }),
      "GET /api/me": () => Response.json({ ...patient, role: "Doctor" }),
    });

    renderWithIntl(<DoctorSignupBanner enabled />);

    await waitFor(() => expect(screen.queryByText(title)).toBeNull());
  });

  it("stays away when the API is unreachable, rather than asking a patient to register", async () => {
    stubApi({
      "GET /api/features": () => Response.json({ features: { clinicSignup: true } }),
      "GET /api/me": () => problem("SERVICE_BUSY", 503),
    });

    renderWithIntl(<DoctorSignupBanner enabled />);

    await waitFor(() => expect(screen.queryByText(title)).toBeNull());
  });
});
