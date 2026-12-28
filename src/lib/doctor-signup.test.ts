import { describe, expect, it } from "vitest";

import { defaultFeatures } from "./features";
import { doctorSignupEnabled, showDoctorSignupBanner } from "./doctor-signup";

const audience = { enabled: true, signedOut: false, hasBookings: false, isPatient: true };

describe("showDoctorSignupBanner", () => {
  it("is hidden while the switch is off, whoever is looking", () => {
    expect(showDoctorSignupBanner({ ...audience, enabled: false, signedOut: true })).toBe(false);
    expect(showDoctorSignupBanner({ ...audience, enabled: false })).toBe(false);
  });

  it("is shown to a visitor who is not signed in", () => {
    expect(showDoctorSignupBanner({ ...audience, signedOut: true, isPatient: false })).toBe(true);
  });

  it("is shown to a patient who has never booked", () => {
    expect(showDoctorSignupBanner(audience)).toBe(true);
  });

  it("is hidden once the patient has a booking", () => {
    expect(showDoctorSignupBanner({ ...audience, hasBookings: true })).toBe(false);
  });

  it("is hidden from a clinic user", () => {
    expect(showDoctorSignupBanner({ ...audience, isPatient: false })).toBe(false);
  });
});

describe("doctorSignupEnabled", () => {
  it("follows the switch and defaults to off", () => {
    expect(doctorSignupEnabled({ clinicSignup: true })).toBe(true);
    expect(doctorSignupEnabled(defaultFeatures())).toBe(false);
  });
});
