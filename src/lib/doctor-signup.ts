import type { Features } from "./features";

/**
 * Who sees «هل أنت طبيب؟ سجّل عيادتك معنا.» (dr-booking-backend#290, CS3): a visitor who is not signed
 * in, or a patient who has never booked. A clinic user and a patient with a booking never see it.
 *
 * Kept pure so the rule can be read and tested without the page around it.
 */
export function showDoctorSignupBanner({
  enabled,
  signedOut,
  hasBookings,
  isPatient,
}: {
  enabled: boolean;
  signedOut: boolean;
  hasBookings: boolean;
  isPatient: boolean;
}): boolean {
  if (!enabled) return false;
  if (signedOut) return true;
  return isPatient && !hasBookings;
}

/** The switch alone, for the footer link and the form page. */
export function doctorSignupEnabled(features: Partial<Features>): boolean {
  return Boolean(features.clinicSignup);
}
