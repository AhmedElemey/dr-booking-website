import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { PlaceGovernorate } from "@/lib/api/types";
import { problem, renderWithIntl, stubApi } from "@/test/render";

import { ClinicSignupForm } from "./clinic-signup-form";

// CS3 (dr-booking-backend#290): the doctor's own form. It sends one request, says the request arrived,
// and never signs the visitor in.
const specialties = [{ id: "sp1", name: "Dentistry" }];
const places: PlaceGovernorate[] = [
  {
    id: "g1",
    code: "cairo",
    name: "Cairo",
    nameAr: "القاهرة",
    nameEn: "Cairo",
    cities: [{ id: "ci1", name: "Maadi", nameAr: "المعادي", nameEn: "Maadi" }],
  },
];

function fill() {
  fireEvent.change(screen.getByLabelText("Doctor's name"), { target: { value: "أحمد" } });
  fireEvent.change(screen.getByLabelText("Mobile number"), { target: { value: "01012345678" } });
  fireEvent.change(screen.getByLabelText("Specialty"), { target: { value: "sp1" } });
  fireEvent.change(screen.getByLabelText("Clinic name"), { target: { value: "عيادة" } });
  fireEvent.change(screen.getByLabelText("Governorate"), { target: { value: "g1" } });
  fireEvent.change(screen.getByLabelText("City"), { target: { value: "ci1" } });
  fireEvent.change(screen.getByLabelText("Syndicate registration number"), {
    target: { value: "12345" },
  });
}

describe("ClinicSignupForm", () => {
  it("refuses an empty form without calling the API", () => {
    const calls = stubApi({});

    renderWithIntl(<ClinicSignupForm specialties={specialties} places={places} />);
    fireEvent.submit(screen.getByRole("button", { name: "Send the request" }).closest("form")!);

    expect(screen.getAllByText("This field is required.").length).toBeGreaterThan(3);
    expect(calls).toHaveLength(0);
  });

  it("refuses a phone that is not an Egyptian mobile", () => {
    const calls = stubApi({});

    renderWithIntl(<ClinicSignupForm specialties={specialties} places={places} />);
    fill();
    fireEvent.change(screen.getByLabelText("Mobile number"), { target: { value: "123" } });
    fireEvent.submit(screen.getByRole("button", { name: "Send the request" }).closest("form")!);

    expect(screen.getByText("Enter a valid Egyptian mobile number.")).toBeTruthy();
    expect(calls).toHaveLength(0);
  });

  it("posts the contract's fields and says the request arrived", async () => {
    const calls = stubApi({
      "POST /api/clinic-signups": () => Response.json({ received: true }, { status: 202 }),
    });

    renderWithIntl(<ClinicSignupForm specialties={specialties} places={places} />);
    fill();
    fireEvent.submit(screen.getByRole("button", { name: "Send the request" }).closest("form")!);

    expect(await screen.findByText("We received your request")).toBeTruthy();
    expect(screen.getByText("We will contact you on your number after the review.")).toBeTruthy();
    expect(calls).toHaveLength(1);
    expect(JSON.parse(calls[0].init.body as string)).toEqual({
      doctorNameAr: "أحمد",
      doctorNameEn: "أحمد",
      phone: "+201012345678",
      specialtyId: "sp1",
      clinicNameAr: "عيادة",
      clinicNameEn: "عيادة",
      governorateId: "g1",
      cityId: "ci1",
      syndicateNumber: "12345",
    });
  });

  it("says the form is closed when the switch went off under it", async () => {
    stubApi({ "POST /api/clinic-signups": () => problem("FEATURE_DISABLED", 403) });

    renderWithIntl(<ClinicSignupForm specialties={specialties} places={places} />);
    fill();
    fireEvent.submit(screen.getByRole("button", { name: "Send the request" }).closest("form")!);

    expect(await screen.findByText("Registration is not available right now. Please try again later.")).toBeTruthy();
    await waitFor(() => expect(screen.queryByText("We received your request")).toBeNull());
  });

  it("refuses a syndicate number that is not 3 to 20 digits", () => {
    const calls = stubApi({});

    renderWithIntl(<ClinicSignupForm specialties={specialties} places={places} />);
    fill();
    fireEvent.change(screen.getByLabelText("Syndicate registration number"), {
      target: { value: "12" },
    });
    fireEvent.submit(screen.getByRole("button", { name: "Send the request" }).closest("form")!);

    expect(
      screen.getByText("Enter the registration number in digits only, 3 to 20 digits."),
    ).toBeTruthy();
    expect(calls).toHaveLength(0);
  });

  it("accepts a syndicate number in Arabic-Indic digits and sends Latin ones", async () => {
    const calls = stubApi({
      "POST /api/clinic-signups": () => Response.json({ received: true }, { status: 202 }),
    });

    renderWithIntl(<ClinicSignupForm specialties={specialties} places={places} />);
    fill();
    fireEvent.change(screen.getByLabelText("Syndicate registration number"), {
      target: { value: "١٢٣٤٥٦" },
    });
    fireEvent.submit(screen.getByRole("button", { name: "Send the request" }).closest("form")!);

    expect(await screen.findByText("We received your request")).toBeTruthy();
    expect(JSON.parse(calls[0].init.body as string).syndicateNumber).toBe("123456");
  });

  it("accepts Arabic-Indic digits in the phone", async () => {
    const calls = stubApi({
      "POST /api/clinic-signups": () => Response.json({ received: true }, { status: 202 }),
    });

    renderWithIntl(<ClinicSignupForm specialties={specialties} places={places} />);
    fill();
    fireEvent.change(screen.getByLabelText("Mobile number"), { target: { value: "٠١٠١٢٣٤٥٦٧٨" } });
    fireEvent.submit(screen.getByRole("button", { name: "Send the request" }).closest("form")!);

    expect(await screen.findByText("We received your request")).toBeTruthy();
    expect(JSON.parse(calls[0].init.body as string).phone).toBe("+201012345678");
  });
});
